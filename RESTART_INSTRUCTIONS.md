# 🔄 Hướng dẫn Restart Dev Server để load biến môi trường

## Vấn đề:
File `.env.local` đã tạo nhưng biến môi trường chưa được load vì dev server chưa được restart.

## Giải pháp:

### Bước 1: Dừng Dev Server
- Tìm terminal đang chạy `npm run dev`
- Nhấn `Ctrl + C` để dừng server
- Đợi đến khi thấy thông báo server đã dừng

### Bước 2: Khởi động lại Dev Server
```bash
cd frontend
npm run dev
```

### Bước 3: Refresh trình duyệt
- Mở trình duyệt
- Nhấn `F5` hoặc `Ctrl + R` để refresh
- Mở Console (F12)
- Kiểm tra log: `🔍 Cloudinary Configuration Test`

### Bước 4: Xác nhận
Bạn sẽ thấy:
```
✅ Configuration looks good!
Cloud Name: dxentrra5
Upload Preset: unsigned_upload
```

## Lưu ý:
- Vite chỉ load `.env.local` khi server khởi động
- Mỗi lần sửa `.env.local`, phải restart server
- Không cần rebuild, chỉ cần restart dev server

