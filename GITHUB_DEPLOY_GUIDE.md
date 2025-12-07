# Hướng dẫn đẩy Frontend lên GitHub

## Bước 1: Khởi tạo Git Repository (nếu chưa có)

```bash
cd frontend
git init
```

## Bước 2: Thêm tất cả files vào staging

```bash
git add .
```

## Bước 3: Commit code

```bash
git commit -m "Initial commit: Frontend LMS Dashboard"
```

## Bước 4: Tạo repository trên GitHub

1. Đăng nhập vào GitHub
2. Tạo repository mới (ví dụ: `frontend_ecenter`)
3. **KHÔNG** tích vào "Initialize with README" nếu bạn đã có code

## Bước 5: Kết nối với GitHub và push code

```bash
# Thêm remote repository (thay YOUR_USERNAME và REPO_NAME)
git remote add origin https://github.com/YOUR_USERNAME/REPO_NAME.git

# Đổi tên branch thành main (nếu cần)
git branch -M main

# Push code lên GitHub
git push -u origin main
```

## Bước 6: Cấu hình Render.com

1. Đăng nhập vào Render.com
2. Tạo **Static Site** mới
3. Kết nối với GitHub repository vừa tạo
4. Cấu hình:
   - **Build Command**: `npm install && npm run build`
   - **Publish Directory**: `dist`
   - **Node Version**: `22.16.0` (hoặc version bạn đang dùng)

## Lưu ý quan trọng:

1. **File .gitignore** đã có sẵn, sẽ tự động bỏ qua:
   - `node_modules/`
   - `dist/`
   - Các file không cần thiết khác

2. **Environment Variables** trên Render:
   - Thêm biến môi trường `VITE_API_URL` nếu cần

3. **Sau khi push**, Render sẽ tự động build và deploy khi có commit mới

## Các lệnh hữu ích:

```bash
# Xem trạng thái git
git status

# Xem các file đã thay đổi
git diff

# Xem lịch sử commit
git log

# Push code mới lên GitHub
git add .
git commit -m "Mô tả thay đổi"
git push
```

