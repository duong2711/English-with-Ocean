/* Một kết nối Supabase dùng chung cho cả trang.
   Trước đây mỗi module tự gọi createClient, nên khi quay lại tab, mọi client cùng khôi phục
   phiên đăng nhập và phát tín hiệu chéo cho nhau (N client = N×N sự kiện), gây đứng web.
   Nạp ngay sau thư viện supabase-js, trước mọi module. */
(function () {
    'use strict';
    var lib = window.supabase;
    if (!lib || !lib.createClient || lib.__lddShared) return;
    var make = lib.createClient.bind(lib);
    var cache = Object.create(null);

    function shared(url, key, options) {
        var o = options || {};
        var auth = o.auth || {};
        // Client có cấu hình riêng thật sự (lưu phiên nơi khác, header riêng...) vẫn tạo độc lập.
        if (o.global || o.db || o.realtime || auth.storage || auth.storageKey || auth.flowType ||
            auth.persistSession === false) return make(url, key, options);
        var id = url + '|' + key;
        // Luôn dùng cấu hình mặc định để đăng nhập Google (đọc phiên từ URL) vẫn hoạt động.
        return cache[id] || (cache[id] = make(url, key));
    }

    window.supabase = Object.assign({}, lib, { createClient: shared, __lddShared: true });
})();
