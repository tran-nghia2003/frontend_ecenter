# 🎓 LMS Dashboard - Hệ thống quản lý học tập trực tuyến

## 📋 Tổng quan

LMS Dashboard là một hệ thống quản lý học tập trực tuyến hoàn chỉnh với phân quyền theo vai trò, được xây dựng với React, TypeScript, và Ant Design. Hệ thống hỗ trợ đầy đủ các chức năng quản lý từ quản trị hệ thống đến giảng dạy và học tập.

## 🚀 Công nghệ sử dụng

### Frontend
- **React 19** - UI Framework hiện đại
- **TypeScript** - Type safety và developer experience
- **Vite** - Build tool nhanh và hiệu quả
- **Ant Design** - UI Component Library đẹp và professional
- **React Router** - Client-side routing
- **React Query** - Data fetching và caching
- **Zustand** - State management nhẹ và đơn giản
- **Axios** - HTTP client
- **Tailwind CSS** - Utility-first CSS

### Backend
- **NestJS** - Node.js framework
- **Prisma** - Type-safe ORM
- **PostgreSQL** - Database
- **JWT** - Authentication
- **RBAC** - Role-based access control

## 🏗️ Kiến trúc hệ thống

### Phân quyền theo vai trò

#### 🛠️ SYSTEM ADMIN (Quản trị hệ thống)
- **Mục tiêu**: Quản lý toàn bộ nền tảng, phân quyền, cấu hình hệ thống
- **Chức năng chính**:
  - 👥 User & Role Management (CRUD users, roles, user_roles)
  - 🔐 Permission Control (Gán quyền role_permissions)
  - ⚙️ System Settings (Quản lý system_settings, app_utilities)
  - 📊 Activity Monitoring (Xem nhật ký activity_logs)
  - 💬 Notifications & Chat AI (Theo dõi toàn bộ chats)
  - 💾 Backup & Data Integrity (Xuất dữ liệu, kiểm tra lỗi)

#### 🎓 ACADEMIC MANAGER (Trưởng phòng đào tạo)
- **Mục tiêu**: Quản lý học thuật, khóa học, lớp học, giáo viên
- **Chức năng chính**:
  - 📚 Courses (CRUD courses, course_teachers, course_prerequisites)
  - 📘 Lessons & Learning Content (CRUD lessons, vocabularies, exercises)
  - 🏫 Classes (Lập lịch, phân công lớp, duyệt kết quả thi)
  - 🎓 Certificates (Cấp chứng chỉ)
  - 📊 Reports & Progress (Xem tiến độ, thống kê kết quả)
  - 🧩 Utilities (Cấu hình tính năng học tập)

#### 💼 SALES STAFF (Nhân viên trung tâm)
- **Mục tiêu**: Quản lý học viên, đăng ký, thanh toán
- **Chức năng chính**:
  - 👥 Student Management (Xem/thêm học viên)
  - 🧾 Payments (Ghi nhận thanh toán, quản lý hóa đơn)
  - 📝 Registrations (Ghi danh học viên vào khóa)
  - 📞 Communication (Gửi thông báo, hỗ trợ học viên)
  - 📈 Reports (Thống kê học viên, doanh thu)

#### 👩‍🏫 TEACHER (Giáo viên)
- **Mục tiêu**: Soạn bài, giảng dạy, theo dõi học viên
- **Chức năng chính**:
  - 📚 Courses & Lessons (Xem/chỉnh sửa khóa học, soạn bài)
  - 🎧 Exercises (Soạn listening, pronunciation, quiz, writing)
  - ✍️ Grading (Chấm bài viết, nhập điểm thi)
  - 🏫 Classes (Tham gia/giảng dạy lớp, điểm danh)
  - 📈 Progress (Theo dõi tiến độ học viên)
  - 💬 Communication (Chat, gửi thông báo)

## 📁 Cấu trúc dự án

```
frontend/
├── src/
│   ├── components/          # Reusable components
│   │   ├── auth/           # Authentication components
│   │   ├── layout/         # Layout components
│   │   └── common/         # Common components
│   ├── pages/              # Page components
│   │   ├── admin/          # System Admin pages
│   │   ├── academic/       # Academic Manager pages
│   │   ├── sales/          # Sales Staff pages
│   │   ├── teacher/        # Teacher pages
│   │   ├── auth/           # Authentication pages
│   │   ├── dashboard/      # Dashboard pages
│   │   ├── users/          # User management pages
│   │   ├── courses/        # Course management pages
│   │   ├── lessons/        # Lesson management pages
│   │   ├── classes/        # Class management pages
│   │   ├── progress/       # Progress tracking pages
│   │   ├── payments/       # Payment management pages
│   │   ├── notifications/  # Notification pages
│   │   ├── system/         # System settings pages
│   │   └── error/          # Error pages
│   ├── services/           # API services
│   ├── stores/             # State management
│   ├── types/              # TypeScript type definitions
│   └── utils/              # Utility functions
```

## 🔧 Cài đặt và chạy

### 1. Cài đặt dependencies

```bash
cd frontend
npm install
```

### 2. Tạo file environment

Tạo file `.env.local` trong thư mục `frontend/`:

```env
VITE_API_URL=http://localhost:3000
```

### 3. Chạy ứng dụng

```bash
npm run dev
```

Ứng dụng sẽ chạy tại `http://localhost:5173`

### 4. Build production

```bash
npm run build
```

## 🔐 Authentication & Authorization

### Tài khoản test

Sử dụng các tài khoản từ seed data:

| Role | Email | Password | Mô tả |
|------|-------|----------|-------|
| **System Admin** | `tranminhnghia4600@gmail.com` | `123456` | Quản trị toàn hệ thống |
| **Academic Manager** | `nghia3008aaa@gmail.com` | `123456` | Quản lý học thuật |
| **Sales Staff** | `tmnghia4600@gmail.com` | `123456` | Quản lý học viên & thanh toán |
| **Teacher** | `nghiapha1234@gmail.com` | `123456` | Giảng dạy & chấm bài |
| **Student** | `nguyenvana@gmail.com` | `123456` | Học viên (mobile app) |

### Phân quyền chi tiết

| Module | System Admin | Academic Manager | Sales Staff | Teacher |
|--------|-------------|-----------------|-------------|---------|
| 👥 Users & Roles | ✅ Full CRUD + phân quyền | ❌ | ❌ | ❌ |
| 🎓 Courses & Lessons | ✅ Quản lý toàn bộ | ✅ Tạo/cập nhật/gán giáo viên | ❌ | ✅ Soạn & cập nhật bài của mình |
| 📚 Learning Contents | ✅ Full quyền | ✅ Quản lý nội dung | ❌ | ✅ Soạn & chấm bài |
| 🏫 Classes | ✅ Toàn quyền | ✅ Lập lịch & phân công giáo viên | ❌ | ✅ Dạy & chấm thi |
| 📈 Progress & Analytics | ✅ Xem toàn hệ thống | ✅ Xem theo khóa/giáo viên | ✅ Xem danh sách học viên | ✅ Xem tiến độ lớp dạy |
| 💰 Payments | ✅ Kiểm soát toàn bộ | ❌ | ✅ Tạo/ghi nhận thanh toán | ❌ |
| 🧾 Certificates | ✅ Toàn quyền | ✅ Duyệt cấp chứng chỉ | ❌ | ❌ |
| 💬 Chat/Notifications | ✅ Theo dõi hoạt động | ✅ Gửi thông báo học viên | ✅ Hỗ trợ học viên | ✅ Trả lời/phản hồi |
| ⚙️ System Settings | ✅ Cấu hình toàn hệ thống | ❌ | ❌ | ❌ |

## 🎨 Tính năng chính

### ✅ Đã hoàn thành

#### 🔐 Authentication & Authorization
- JWT authentication với refresh token
- Role-based access control (RBAC)
- Permission-based authorization
- Protected routes và middleware
- Login/logout với redirect

#### 🎨 UI/UX
- Responsive design cho mọi thiết bị
- Modern UI với Ant Design
- Dark/Light theme support
- Internationalization (i18n) ready
- Accessibility compliance

#### 📊 Dashboard & Analytics
- Role-based dashboard
- Real-time statistics
- Progress tracking
- Activity monitoring
- Customizable widgets

#### 👥 User Management
- CRUD operations cho users
- Role assignment và management
- User status management
- Avatar upload
- Search và pagination

#### 📚 Course Management
- CRUD operations cho courses
- Course prerequisites
- Teacher assignment
- Course reviews
- Media upload

#### 📘 Lesson Management
- CRUD operations cho lessons
- Content management (vocabulary, listening, quiz, writing)
- Media attachments
- Order management

#### 🏫 Class Management
- Online/Offline classes
- Schedule management
- Attendance tracking
- Exam management
- Score recording

#### 💰 Payment Management
- Payment recording
- Status tracking
- Invoice generation
- Refund management
- Payment methods

#### 💬 Communication
- Real-time chat
- Notification system
- Email integration
- Support tickets

#### ⚙️ System Administration
- System settings
- User management
- Role & permission management
- Activity logs
- Backup & restore

### 🚧 Đang phát triển

- [ ] Real-time notifications
- [ ] File upload với progress
- [ ] Advanced reporting
- [ ] Mobile app integration
- [ ] Video streaming
- [ ] AI-powered features

## 🔌 API Integration

### Endpoints chính

| Module | Endpoint | Method | Mô tả |
|--------|----------|--------|-------|
| **Auth** | `/auth/login` | POST | Đăng nhập |
| **Auth** | `/auth/register` | POST | Đăng ký |
| **Auth** | `/auth/profile` | GET | Lấy thông tin profile |
| **Users** | `/users` | GET | Lấy danh sách users |
| **Users** | `/users/students` | GET | Lấy danh sách học viên |
| **Courses** | `/courses` | GET/POST | CRUD courses |
| **Lessons** | `/lessons` | GET/POST | CRUD lessons |
| **Classes** | `/classes` | GET/POST | CRUD classes |
| **Payments** | `/payments` | GET/POST | CRUD payments |
| **Progress** | `/progress` | GET | Lấy tiến độ học tập |

### Error Handling

- Global error boundary
- API error interceptors
- User-friendly error messages
- Retry mechanisms
- Offline support

## 🚀 Deployment

### Vercel

```bash
npm run build
# Deploy dist/ folder to Vercel
```

### Netlify

```bash
npm run build
# Deploy dist/ folder to Netlify
```

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "preview"]
```

## 📱 Mobile Support

- Responsive design
- Touch-friendly interface
- Mobile-optimized components
- Progressive Web App (PWA) ready
- Offline functionality

## 🛡️ Security

- JWT token authentication
- Role-based access control
- Permission-based authorization
- Secure API communication
- Input validation & sanitization
- XSS protection
- CSRF protection

## 🧪 Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Coverage
npm run test:coverage
```

## 📈 Performance

- Code splitting
- Lazy loading
- Image optimization
- Caching strategies
- Bundle optimization
- CDN integration

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

## 📞 Support

Nếu bạn gặp vấn đề, vui lòng tạo issue hoặc liên hệ:

- Email: support@lms-dashboard.com
- GitHub Issues: [Create Issue](https://github.com/your-repo/issues)

## 🎯 Roadmap

### Phase 1 (Completed)
- ✅ Core authentication & authorization
- ✅ User management
- ✅ Course & lesson management
- ✅ Basic dashboard

### Phase 2 (In Progress)
- 🔄 Advanced reporting
- 🔄 Real-time notifications
- 🔄 File management
- 🔄 Mobile optimization

### Phase 3 (Planned)
- 📋 AI-powered features
- 📋 Video streaming
- 📋 Advanced analytics
- 📋 Third-party integrations

---

**🎉 Chúc mừng! Bạn đã có một hệ thống LMS Dashboard hoàn chỉnh và chuyên nghiệp!**