// A few V1 example sentences omit the headword or use a different expression.
// These overrides apply only when the original does not yield a valid gap.
const edits = `performing arts|The performing arts include music and dance.|Nghệ thuật biểu diễn bao gồm âm nhạc và múa.
go in for|gone in for
teachers' day|Teachers' Day
desert|We rode camels across the desert.|Chúng tôi cưỡi lạc đà qua sa mạc.
plastic bag|I brought a cloth bag instead of a plastic bag.|Tôi mang túi vải thay vì túi ni lông.
community service|Our class does community service every Sunday.|Lớp chúng tôi làm công việc phục vụ cộng đồng mỗi Chủ nhật.
puppet theatre|We visited a water puppet theatre in Hanoi.|Chúng tôi đã đến một nhà hát múa rối nước ở Hà Nội.
traditional dish|Pho is a traditional dish in Viet Nam.|Phở là món ăn truyền thống ở Việt Nam.
road sign|The road sign tells drivers to stop.|Biển báo giao thông yêu cầu tài xế dừng lại.
messaging friends|My sister enjoys messaging friends after school.|Em gái tôi thích nhắn tin cho bạn bè sau giờ học.
raise livestock|Many families here raise livestock.|Nhiều gia đình ở đây chăn nuôi gia súc.
ornamental tree|We bought an ornamental tree for Tet.|Chúng tôi đã mua một cây cảnh dịp Tết.
maintain traditions|Festivals help people maintain traditions.|Lễ hội giúp người dân duy trì truyền thống.
tornado|A tornado damaged several houses.|Một cơn lốc xoáy đã làm hư hại vài ngôi nhà.
landslide|The landslide blocked the mountain road.|Vụ sạt lở đất đã chặn con đường trên núi.
volcanic eruption|The volcanic eruption covered the town in ash.|Vụ phun trào núi lửa khiến thị trấn phủ đầy tro.
manage time|A daily plan helps students manage time better.|Kế hoạch hằng ngày giúp học sinh quản lý thời gian tốt hơn.
put up a tent|put up our tent
go snorkelling|went snorkelling
give a performance|gave a performance
learn by rote|We used to learn by rote at school.|Trước đây chúng tôi thường học thuộc lòng ở trường.
check-in|The check-in desk is near the entrance.|Quầy làm thủ tục ở gần lối vào.
make the bed|make my bed
brush teeth|brush my teeth
wash face|washes her face
do homework|do my homework
check email|check my email
wash dishes|wash the dishes
do laundry|do the laundry
hang clothes|hangs the clothes
fold clothes|fold the clothes
water plants|waters the plants
take a bath|take a warm bath
brush hair|brush my hair
pack a bag|pack my bag
fall asleep|fell asleep
heart|I drew a heart on the card.|Tôi đã vẽ một trái tim lên tấm thiệp.
throw|threw
catch|caught
shoot|shot
referee whistle|The referee whistle is on the table.|Còi trọng tài nằm trên bàn.
fog|The thick fog made driving difficult.|Sương mù dày đặc khiến việc lái xe khó khăn.`
export const fixes = new Map(
  edits.split('\n').map((line) => {
    const [id, key, tr] = line.split('|')
    return [id, tr ? { key: id, sentence: key, tr, ex: key } : { key }]
  }),
)
