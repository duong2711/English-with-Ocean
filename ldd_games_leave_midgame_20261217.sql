-- LDD English: rời phòng giữa ván cho Bắn từ, Tìm từ còn thiếu, Đua xe, Lô tô.
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor.
--
-- Quy tắc:
--   * Chơi đơn: thoát KHÔNG đổi gì trên máy chủ, tiến độ được giữ nguyên để vào lại chơi tiếp.
--   * Chơi nhiều người: người thoát bị gỡ khỏi phòng.
--       - Còn từ 2 người chơi trở lên  -> ván tiếp tục.
--       - Còn 1 hoặc 0 người           -> ván kết thúc (hiện kết quả, rồi trở về màn chuẩn bị).
--
-- Mọi hàm đều SECURITY DEFINER, chỉ cho phép người đang ở trong phòng tự rời (auth.uid()).

-- ---------------------------------------------------------------------------
-- Bắn từ + Tìm từ còn thiếu (dùng chung ldd_shooter_rooms / ldd_shooter_players)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ldd_shooter_leave_play(p_room uuid)
RETURNS public.ldd_shooter_rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
 v_uid uuid := (SELECT auth.uid());
 v_room public.ldd_shooter_rooms;
 v_remaining int;
 v_exhausted int;
 v_round int;
 v_after int;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 SELECT * INTO v_room FROM public.ldd_shooter_rooms WHERE id=p_room FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.ldd_shooter_players WHERE room_id=p_room AND user_id=v_uid)
 THEN RETURN v_room; END IF;
 -- Chơi đơn, phòng chờ hoặc ván đã xong: không thay đổi gì ở đây.
 IF v_room.status<>'playing' OR v_room.capacity<=1 THEN RETURN v_room; END IF;

 DELETE FROM public.ldd_shooter_players WHERE room_id=p_room AND user_id=v_uid;
 SELECT count(*) INTO v_remaining FROM public.ldd_shooter_players WHERE room_id=p_room;

 IF v_remaining<=1 THEN
  UPDATE public.ldd_shooter_rooms
     SET status='finished',finished_at=clock_timestamp()
   WHERE id=p_room RETURNING * INTO v_room;
  RETURN v_room;
 END IF;

 -- Tìm từ còn thiếu: nếu mọi người còn lại đã hết 2 lượt trả lời sai thì sang câu tiếp.
 IF coalesce(v_room.word_list->0->>'game_mode','')='word_cloud' THEN
  v_round:=v_room.cloud_round_index;
  SELECT count(*) INTO v_exhausted FROM public.ldd_cloud_wrong_attempts w
   WHERE w.room_id=p_room AND w.round_index=v_round AND w.wrong_count=2
     AND EXISTS(SELECT 1 FROM public.ldd_shooter_players p WHERE p.room_id=p_room AND p.user_id=w.user_id);
  IF v_exhausted>=v_remaining THEN
   v_after:=v_round+1;
   UPDATE public.ldd_shooter_rooms
      SET cloud_round_index=v_after,
          status=CASE WHEN v_after>=30 THEN 'finished' ELSE 'playing' END,
          finished_at=CASE WHEN v_after>=30 THEN clock_timestamp() ELSE finished_at END
    WHERE id=p_room RETURNING * INTO v_room;
  END IF;
 END IF;
 -- Nếu người thoát là chủ phòng, nhường quyền chủ phòng cho người còn lại (slot nhỏ nhất).
 IF v_room.host_user_id=v_uid THEN
  UPDATE public.ldd_shooter_rooms
     SET host_user_id=(SELECT user_id FROM public.ldd_shooter_players WHERE room_id=p_room ORDER BY slot LIMIT 1)
   WHERE id=p_room RETURNING * INTO v_room;
 END IF;
 RETURN v_room;
END $fn$;

-- Người còn lại cũng phải được tính đúng khi chấm vòng "Tìm từ còn thiếu":
-- số người chơi hiện có = số hàng trong ldd_shooter_players nên không cần sửa ldd_cloud_answer.

-- ---------------------------------------------------------------------------
-- Đua xe từ vựng
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vocab_race_leave_play(p_room uuid)
RETURNS public.vocab_race_rooms
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE
 v_uid uuid:=auth.uid();
 v_room public.vocab_race_rooms;
 v_remaining int;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 SELECT * INTO v_room FROM public.vocab_race_rooms WHERE id=p_room FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.vocab_race_players WHERE room_id=p_room AND user_id=v_uid)
 THEN RETURN v_room; END IF;
 -- Chơi đơn (đánh dấu play_mode=solo), phòng chờ hoặc ván đã xong: giữ nguyên.
 IF v_room.status<>'playing' OR coalesce(v_room.questions->0->>'play_mode','')='solo'
 THEN RETURN v_room; END IF;

 DELETE FROM public.vocab_race_players WHERE room_id=p_room AND user_id=v_uid;
 DELETE FROM public.vocab_race_lane_claims WHERE room_id=p_room AND round_index=v_room.round_index AND user_id=v_uid AND NOT correct;
 SELECT count(*) INTO v_remaining FROM public.vocab_race_players WHERE room_id=p_room;

 IF v_remaining<=1 THEN
  UPDATE public.vocab_race_rooms
     SET status='finished',ended_at=clock_timestamp(),
         last_result=jsonb_build_object('type','players_left','at',clock_timestamp())
   WHERE id=p_room RETURNING * INTO v_room;
  RETURN v_room;
 END IF;

 IF v_room.host_user_id=v_uid THEN
  UPDATE public.vocab_race_rooms
     SET host_user_id=(SELECT user_id FROM public.vocab_race_players WHERE room_id=p_room ORDER BY slot LIMIT 1)
   WHERE id=p_room RETURNING * INTO v_room;
 END IF;
 RETURN v_room;
END $fn$;

-- ---------------------------------------------------------------------------
-- Lô tô (một hàng loto_game id=1, 3 vai: trọng tài / người chơi 1 / người chơi 2)
-- Người thật = id khác 3 id máy. Chỉ xử lý khi ván đang chơi và có từ 2 người thật trở lên.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.loto_leave_play(p_user_id uuid)
RETURNS public.loto_game
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE
 v_uid uuid:=auth.uid();
 v_row public.loto_game;
 c_admin constant uuid:='00000000-0000-4000-8000-000000000001';
 c_p1 constant uuid:='00000000-0000-4000-8000-000000000002';
 c_p2 constant uuid:='00000000-0000-4000-8000-000000000003';
 v_humans int;
 v_role text;
BEGIN
 IF v_uid IS NULL OR p_user_id IS DISTINCT FROM v_uid THEN RAISE EXCEPTION 'not_your_role'; END IF;
 SELECT * INTO v_row FROM public.loto_game WHERE id=1 FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 v_role:=CASE WHEN v_row.admin_id=v_uid THEN 'admin'
              WHEN v_row.player1_id=v_uid THEN 'p1'
              WHEN v_row.player2_id=v_uid THEN 'p2' END;
 IF v_role IS NULL OR v_row.status<>'playing' THEN RETURN v_row; END IF;

 v_humans:=(v_row.admin_id IS NOT NULL AND v_row.admin_id<>c_admin)::int
         + (v_row.player1_id IS NOT NULL AND v_row.player1_id<>c_p1)::int
         + (v_row.player2_id IS NOT NULL AND v_row.player2_id<>c_p2)::int;
 -- Chơi đơn (1 người thật): giữ nguyên tiến độ.
 IF v_humans<2 THEN RETURN v_row; END IF;

 -- Máy thay vào chỗ người thoát.
 IF v_role='admin' THEN
  UPDATE public.loto_game SET admin_id=c_admin,admin_email='Máy' WHERE id=1;
 ELSIF v_role='p1' THEN
  UPDATE public.loto_game SET player1_id=c_p1,player1_email='Máy' WHERE id=1;
 ELSE
  UPDATE public.loto_game SET player2_id=c_p2,player2_email='Máy' WHERE id=1;
 END IF;

 -- Còn 1 người thật -> kết thúc ván; còn từ 2 người thật -> ván tiếp tục.
 IF v_humans-1<=1 THEN
  UPDATE public.loto_game SET status='finished',lifecycle_state='active',
         lifecycle_deadline=NULL,lifecycle_confirm_deadline=NULL
   WHERE id=1;
 END IF;
 SELECT * INTO v_row FROM public.loto_game WHERE id=1;
 RETURN v_row;
END $fn$;

REVOKE ALL ON FUNCTION public.ldd_shooter_leave_play(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.vocab_race_leave_play(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.loto_leave_play(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ldd_shooter_leave_play(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vocab_race_leave_play(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.loto_leave_play(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
