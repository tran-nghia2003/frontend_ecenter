# 🎓 LMS Dashboard - Hướng dẫn sử dụng chi tiết

## 🚀 Cách chạy ứng dụng

### 1. Chuẩn bị môi trường

```bash
# Đảm bảo đã cài đặt Node.js (phiên bản 18+)
node --version
npm --version

# Di chuyển vào thư mục frontend
cd frontend

# Cài đặt dependencies
npm install
```

### 2. Cấu hình môi trường

Tạo file `.env.local` trong thư mục `frontend/`:

```env
VITE_API_URL=http://localhost:3000
```

### 3. Chạy ứng dụng

```bash
# Chạy development server
npm run dev

# Hoặc chạy với port cụ thể
npm run dev -- --port 5173
```

Ứng dụng sẽ chạy tại `http://localhost:5173`

### 4. Build production

```bash
# Build cho production
npm run build

# Preview build
npm run preview
```

## 🔐 Đăng nhập và sử dụng

### Tài khoản test

| Role | Email | Password | Quyền hạn |
|------|-------|----------|-----------|
| **System Admin** | `tranminhnghia4600@gmail.com` | `123456` | Toàn quyền hệ thống |
| **Academic Manager** | `nghia3008aaa@gmail.com` | `123456` | Quản lý học thuật |
| **Sales Staff** | `tmnghia4600@gmail.com` | `123456` | Quản lý học viên & thanh toán |
| **Teacher** | `nghiapha1234@gmail.com` | `123456` | Giảng dạy & chấm bài |

### Cách đăng nhập

1. Truy cập `http://localhost:5173/login`
2. Nhập email và password từ bảng trên
3. Click "Đăng nhập"
4. Hệ thống sẽ redirect đến dashboard tương ứng với role

## 🎯 Hướng dẫn sử dụng theo từng role

### 🛠️ SYSTEM ADMIN

#### Truy cập
- URL: `http://localhost:5173/admin`
- Hoặc click "Quản trị hệ thống" trong sidebar

#### Chức năng chính

**1. Quản lý người dùng**
- Xem danh sách tất cả users
- Tạo/sửa/xóa users
- Reset mật khẩu
- Thay đổi trạng thái (active/inactive/banned)
- Gán/quản lý roles

**2. Cài đặt hệ thống**
- Cấu hình chung (tên hệ thống, logo, timeout)
- Bảo mật (độ dài mật khẩu, số lần đăng nhập sai)
- Quản lý permissions

**3. Nhật ký hoạt động**
- Xem log hoạt động của users
- Theo dõi các thao tác quan trọng
- Audit trail

**4. Sao lưu & Khôi phục**
- Xuất dữ liệu users, courses
- Khôi phục từ backup
- Reset hệ thống

### 🎓 ACADEMIC MANAGER

#### Truy cập
- URL: `http://localhost:5173/academic`
- Hoặc click "Quản lý học thuật" trong sidebar

#### Chức năng chính

**1. Quản lý khóa học**
- Tạo/sửa/xóa courses
- Gán giáo viên cho courses
- Quản lý prerequisites
- Upload hình ảnh khóa học

**2. Quản lý bài học**
- Tạo/sửa/xóa lessons
- Quản lý nội dung (vocabulary, listening, quiz, writing)
- Duyệt nội dung từ teachers
- Upload media files

**3. Quản lý lớp học**
- Lập lịch lớp học online/offline
- Phân công giáo viên
- Quản lý lịch thi
- Theo dõi điểm danh

**4. Duyệt chứng chỉ**
- Xem danh sách chứng chỉ chờ duyệt
- Duyệt/từ chối chứng chỉ
- Cấp chứng chỉ hàng loạt

**5. Báo cáo & Thống kê**
- Tiến độ học tập theo khóa học
- Kết quả thi
- Thống kê giáo viên

### 💼 SALES STAFF

#### Truy cập
- URL: `http://localhost:5173/sales`
- Hoặc click "Quản lý học viên" trong sidebar

#### Chức năng chính

**1. Quản lý học viên**
- Xem danh sách học viên
- Thêm học viên mới
- Cập nhật thông tin học viên
- Gọi điện, gửi thông báo

**2. Quản lý thanh toán**
- Ghi nhận thanh toán mới
- Cập nhật trạng thái thanh toán
- Quản lý hóa đơn
- Xử lý hoàn tiền

**3. Ghi danh khóa học**
- Ghi danh học viên vào khóa học
- Quản lý registrations
- Theo dõi trạng thái đăng ký

**4. Hỗ trợ học viên**
- Chat hỗ trợ real-time
- Gửi thông báo
- Xử lý yêu cầu

**5. Báo cáo**
- Doanh thu theo tháng
- Tỷ lệ chuyển đổi
- Thống kê học viên mới

### 👩‍🏫 TEACHER

#### Truy cập
- URL: `http://localhost:5173/teacher`
- Hoặc click "Giảng dạy" trong sidebar

#### Chức năng chính

**1. Khóa học của tôi**
- Xem các khóa học được phân công
- Quản lý bài học trong khóa học
- Thêm bài học mới

**2. Soạn bài học**
- Tạo/sửa bài học
- Thêm nội dung (vocabulary, listening, quiz, writing)
- Upload tài liệu
- Quản lý thứ tự bài học

**3. Lớp học của tôi**
- Xem lịch giảng dạy
- Tham gia lớp học online
- Điểm danh học viên
- Quản lý lớp thi offline

**4. Chấm bài**
- Xem bài tập chờ chấm
- Chấm bài writing
- Nhập điểm thi
- Gửi feedback

**5. Tiến độ học viên**
- Theo dõi tiến độ học tập
- Xem thống kê lớp học
- Đánh giá học viên

**6. Giao tiếp**
- Chat với học viên
- Gửi thông báo lớp học
- Trả lời câu hỏi

## 🎨 Tính năng UI/UX

### Responsive Design
- Tự động adapt với mọi kích thước màn hình
- Mobile-first approach
- Touch-friendly interface

### Navigation
- Sidebar với role-based menu
- Breadcrumb navigation
- Quick access buttons

### Data Tables
- Search và filter
- Pagination
- Sorting
- Export data

### Forms
- Validation real-time
- Auto-save
- File upload với progress
- Rich text editor

### Notifications
- Toast notifications
- Real-time alerts
- Email notifications
- Push notifications

## 🔧 Troubleshooting

### Lỗi thường gặp

**1. Lỗi kết nối API**
```
Error: Network Error
```
- Kiểm tra backend có chạy không
- Kiểm tra VITE_API_URL trong .env.local
- Kiểm tra CORS settings

**2. Lỗi authentication**
```
Error: Unauthorized
```
- Kiểm tra token có hợp lệ không
- Thử đăng nhập lại
- Kiểm tra role permissions

**3. Lỗi build**
```
Error: TypeScript compilation failed
```
- Chạy `npm run build` để xem lỗi chi tiết
- Kiểm tra imports và types
- Chạy `npm run lint` để fix lỗi

**4. Lỗi routing**
```
Error: Route not found
```
- Kiểm tra role có quyền truy cập route không
- Kiểm tra URL có đúng không
- Kiểm tra route configuration

### Debug mode

```bash
# Chạy với debug mode
npm run dev -- --debug

# Chạy với verbose logging
DEBUG=* npm run dev
```

### Logs

```bash
# Xem logs
npm run dev 2>&1 | tee logs.txt

# Xem logs với timestamp
npm run dev 2>&1 | while read line; do echo "$(date): $line"; done
```

## 📊 Performance Tips

### Optimization

1. **Lazy Loading**
   - Components được load khi cần
   - Routes được split theo role

2. **Caching**
   - API responses được cache
   - Static assets được cache

3. **Bundle Optimization**
   - Code splitting
   - Tree shaking
   - Minification

### Monitoring

```bash
# Xem bundle size
npm run build -- --analyze

# Xem performance
npm run dev -- --profile
```

## 🚀 Deployment

### Production Build

```bash
# Build production
npm run build

# Test production build
npm run preview
```

### Environment Variables

```env
# Production
VITE_API_URL=https://api.lms-dashboard.com
VITE_APP_NAME=LMS Dashboard
VITE_APP_VERSION=1.0.0
```

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "preview"]
```

## 📱 Mobile App Integration

### API Endpoints cho Mobile

```javascript
// Mobile-specific endpoints
const mobileEndpoints = {
  login: '/mobile/auth/login',
  courses: '/mobile/courses',
  lessons: '/mobile/lessons',
  progress: '/mobile/progress',
  notifications: '/mobile/notifications'
};
```

### PWA Support

```bash
# Enable PWA
npm install -D vite-plugin-pwa

# Build PWA
npm run build:pwa
```

## 🔒 Security Best Practices

### Authentication
- JWT tokens với expiration
- Refresh token rotation
- Secure cookie storage

### Authorization
- Role-based access control
- Permission-based authorization
- Route guards

### Data Protection
- Input validation
- XSS protection
- CSRF protection
- SQL injection prevention

## 📈 Analytics & Monitoring

### User Analytics
- Page views
- User behavior
- Feature usage
- Performance metrics

### Error Tracking
- Error logging
- Crash reporting
- Performance monitoring
- User feedback

## 🎯 Next Steps

### Phase 2 Features
- [ ] Real-time notifications
- [ ] Advanced reporting
- [ ] File management
- [ ] Mobile optimization

### Phase 3 Features
- [ ] AI-powered features
- [ ] Video streaming
- [ ] Advanced analytics
- [ ] Third-party integrations

---

**🎉 Chúc bạn sử dụng LMS Dashboard hiệu quả!**
