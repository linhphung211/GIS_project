# Ứng dụng: Giám sát và Cảnh báo Chất lượng Không khí (AQI Web GIS)

## Ý tưởng hình thành
Ô nhiễm không khí đang là một trong những vấn đề môi trường nghiêm trọng nhất hiện nay, ảnh hưởng trực tiếp đến sức khỏe cộng đồng. Nhận thấy nhu cầu cấp thiết trong việc theo dõi và cập nhật thông tin về chất lượng không khí theo thời gian thực tại các khu vực khác nhau, ý tưởng xây dựng một hệ thống Web GIS đã được hình thành. Ứng dụng này không chỉ cung cấp các chỉ số chất lượng không khí (AQI) một cách trực quan trên nền tảng bản đồ số mà còn giúp nâng cao nhận thức của người dân trong việc bảo vệ môi trường sống, từ đó có những biện pháp phòng tránh kịp thời.

## Mục tiêu
- **Theo dõi thời gian thực:** Thu thập, xử lý (API Data Process) và hiển thị thông tin về các chỉ số chất lượng không khí (AQI, PM2.5, PM10,...) tại nhiều địa điểm khác nhau.
- **Trực quan hóa dữ liệu:** Sử dụng bản đồ số (GIS) để thể hiện sự phân bố chất lượng không khí một cách sinh động, dễ hiểu, giúp người dùng nhận biết các khu vực có nguy cơ ô nhiễm cao một cách nhanh chóng.
- **Cảnh báo kịp thời:** Cung cấp các mức độ cảnh báo về sức khỏe dựa trên chỉ số AQI để người dùng chủ động có các biện pháp phòng tránh và bảo vệ sức khỏe phù hợp.
- **Hỗ trợ nghiên cứu & quản lý:** Trở thành một nguồn dữ liệu tham khảo cho các nhà nghiên cứu, cũng như hỗ trợ chính quyền địa phương trong việc đưa ra các chính sách quản lý và bảo vệ môi trường.

## Đối tượng người dùng
- **Người dân:** Những người cần theo dõi chất lượng không khí tại khu vực mình sinh sống, làm việc hoặc sắp di chuyển đến để có kế hoạch sinh hoạt an toàn (đặc biệt hữu ích cho những người có bệnh lý về hô hấp, người già và trẻ em).
- **Cơ quan quản lý môi trường:** Cần công cụ giám sát tình trạng ô nhiễm không khí tổng thể để có các biện pháp can thiệp kịp thời.
- **Nhà nghiên cứu & sinh viên:** Sử dụng dữ liệu lưu trữ để phân tích xu hướng môi trường và nghiên cứu tác động của ô nhiễm đến sức khỏe cộng đồng.
- **Các tổ chức liên quan:** Sử dụng thông tin cho các dự án cộng đồng về môi trường và y tế.

## Sơ đồ chức năng ứng dụng
Dưới đây là sơ đồ tổng quan mô tả tương tác và các chức năng chính của ứng dụng:

```mermaid
graph TD
    User([Người dùng]) --> UI[Giao diện Web / Frontend]
    
    UI --> Map[Hiển thị Bản đồ]
    UI --> Locate[Xác định Vị trí]
    UI --> Search[Tìm kiếm Địa điểm]
    UI --> ViewAQI[Xem thông tin & Biểu đồ AQI]
    
    Map --> LBS_Map((Dịch vụ Bản đồ nền))
    Locate --> LBS_Locate((Dịch vụ Định vị))
    Search --> LBS_Geo((Dịch vụ Mã hóa Địa lý))
    ViewAQI --> LBS_AQI((Dịch vụ Dữ liệu AQI))
    
    LBS_AQI --> Backend[Hệ thống Xử lý Dữ liệu]
    Backend --> DB[(Cơ sở dữ liệu Không gian)]
```

## Sơ đồ Use Case (UML)
Dưới đây là sơ đồ Use Case chuẩn mô tả tương tác giữa các tác nhân (Actors) và các chức năng của hệ thống:

```mermaid
flowchart LR
    %% Định nghĩa Actor
    User((👤<br>Người dùng))
    System((⚙️<br>Hệ thống Tự động))

    %% Định nghĩa Các Dịch vụ (Services)
    S_Map["«service»<br>Dịch vụ Bản đồ nền"]
    S_Locate["«service»<br>Dịch vụ Định vị"]
    S_Geo["«service»<br>Dịch vụ Mã hóa địa lý"]
    S_AQI["«service»<br>Dịch vụ Thông tin AQI"]

    %% Khung hệ thống (System Boundary)
    subgraph Web_GIS_AQI [Hệ thống Web GIS Cảnh báo AQI]
        UC1([Xem bản đồ nền])
        UC2([Xác định vị trí hiện tại])
        UC3([Tìm kiếm địa điểm])
        UC4([Xem chỉ số AQI & Cảnh báo])
        UC5([Xem biểu đồ chi tiết])
        
        UC6([Đồng bộ dữ liệu từ API])
        UC7([Quản lý & Nội suy dữ liệu không gian])
    end

    %% Mối quan hệ Actor -> Use Case
    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC5
    
    System --> UC6
    System --> UC7
    
    %% Quan hệ mở rộng (Extend)
    UC5 -. "<< extend >>" .-> UC4

    %% Quan hệ Use Case -> Service (Giống hình mẫu)
    UC1 -->|hiển thị bản đồ| S_Map
    UC2 -->|lấy tọa độ| S_Locate
    UC3 -->|chuyển đổi địa chỉ| S_Geo
    UC4 -->|lấy dữ liệu| S_AQI
    UC6 -->|gọi API| S_AQI
```

## Các Dịch vụ Dựa trên Địa điểm (Location-Based Services)
Để đáp ứng bài toán giám sát không gian, hệ thống sử dụng các dịch vụ LBS cốt lõi sau:

1. **Dịch vụ Bản đồ nền (Base Map Service):**
   - **Mục đích:** Cung cấp lớp hiển thị địa lý trực quan (như OpenStreetMap, hoặc GeoServer). Lớp này làm khung tham chiếu không gian nền tảng để chồng ghép các lớp dữ liệu khác như ranh giới phường/xã, các điểm đo và các mảng màu cảnh báo ô nhiễm không khí.

2. **Dịch vụ Định vị (Positioning / Geolocation Service):**
   - **Mục đích:** Lấy tọa độ vị trí hiện tại của người dùng thông qua trình duyệt hoặc thiết bị. Việc này giúp ứng dụng tự động tập trung bản đồ vào vị trí người dùng đang đứng, từ đó cung cấp ngay lập tức cảnh báo về chất lượng không khí tại chính vị trí của họ mà không cần thao tác tìm kiếm thủ công.

3. **Dịch vụ Mã hóa địa lý (Geocoding Service):**
   - **Mục đích:** Cho phép thanh công cụ tìm kiếm chuyển đổi văn bản (tên đường, địa danh, tên phường/xã) do người dùng nhập vào thành tọa độ địa lý (Vĩ độ, Kinh độ) để điều hướng bản đồ. Ngoài ra, dịch vụ này cũng hỗ trợ dịch ngược tọa độ (Reverse Geocoding) để trích xuất ra địa chỉ cụ thể khi người dùng click vào một điểm bất kỳ.

4. **Dịch vụ Thông tin Chất lượng Không khí (AQI Information Service):**
   - **Mục đích:** Cung cấp và truy vấn dữ liệu không gian về môi trường. Dịch vụ này xử lý việc trả về các chỉ số ô nhiễm (AQI, PM2.5, PM10) theo thời gian thực dựa trên khu vực địa lý, cung cấp dữ liệu chuỗi thời gian để vẽ biểu đồ, đồng thời hỗ trợ phân tích để biểu diễn màu sắc mức độ ô nhiễm lên giao diện người dùng.
