# Gửi em — website lời tâm sự

Bộ mã nguồn đã tách file từ website được tạo cho bạn. Giữ nguyên tông đỏ, hồng pastel, họa tiết SVG, trái tim nảy nhẹ và hiệu ứng hiện từng đoạn khi cuộn.

## Site dùng ngôn ngữ nào?

| Thành phần | Công nghệ |
| --- | --- |
| Bố cục trang | HTML |
| Màu sắc, responsive, chuyển động | CSS |
| Tương tác trong trình duyệt | JavaScript |
| Kiểm tra mật khẩu, cấp phiên và trả nội dung thư | JavaScript chạy trên Cloudflare Workers |
| Họa tiết, favicon | SVG |
| Lời tâm sự và cấu hình | JSON / JSONC |

JavaScript khác Java. Bộ này không cần Java hoặc Python. Node.js dùng để chạy thử và đóng gói; không phải một ngôn ngữ riêng.

## Các file cần giữ đúng vị trí

| File / thư mục | Vai trò |
| --- | --- |
| `index.html` | Trang nhập mật khẩu |
| `heart.html` | Trái tim và khung đọc thư |
| `404.html` | Trang khi nhập sai hoặc truy cập không hợp lệ |
| `assets/style.css` | Toàn bộ giao diện và hiệu ứng CSS |
| `assets/app.js` | Hiện mật khẩu, mở trái tim, cuộn thư và khép thư |
| `assets/favicon.svg` | Biểu tượng tab |
| `content/letter.json` | Nội dung thư, chỉ được máy chủ trả sau đăng nhập |
| `server/worker.js` | Kiểm tra mật khẩu, cookie có chữ ký, các đường dẫn API |
| `scripts/resources.mjs` | Đọc các file nguồn để đóng gói |
| `scripts/build.mjs` | Tạo file triển khai `dist/worker.js` |
| `scripts/dev.mjs` | Máy chủ chạy thử trên máy tính |
| `tests/auth.test.mjs` | Kiểm tra đăng nhập và bảo vệ nội dung |
| `package.json` | Các lệnh chạy và công cụ triển khai |
| `wrangler.jsonc` | Cấu hình Cloudflare Workers |
| `.dev.vars.example` | Mẫu tên biến môi trường; không chứa mật khẩu thật |
| `.gitignore` | Loại trừ bí mật, bản build và thư viện khỏi Git |
| `robots.txt` | Yêu cầu công cụ tìm kiếm không thu thập trang |

## Đưa mã lên GitHub

1. Giải nén gói ZIP.
2. Tạo repository **Private**. Nội dung thư có trong mã nguồn nên repository công khai sẽ cho người khác đọc file đó mà không cần mật khẩu website.
3. Tải toàn bộ **nội dung bên trong** thư mục `gui-em-github` lên repository, giữ nguyên các thư mục con. File `package.json` và `wrangler.jsonc` phải nằm ở thư mục gốc của repository.
4. Kiểm tra đã có `.gitignore` và `.dev.vars.example`. Không đưa `.dev.vars`, `.env`, `node_modules`, `.wrangler` hoặc `dist` lên GitHub.

GitHub lưu mã nguồn. **Bộ này không triển khai trực tiếp bằng GitHub Pages**, vì website có phần kiểm tra mật khẩu ở máy chủ. Nếu chỉ bật Pages hoặc mở `index.html` bằng cách nhấp đúp, các chức năng đăng nhập và lấy thư sẽ không hoạt động đầy đủ.

## Chạy thử trên máy tính

Cài Node.js 22 trở lên. Mở Terminal / PowerShell trong thư mục chứa `package.json`.

1. Sao chép `.dev.vars.example` thành `.dev.vars`.
2. Mở `.dev.vars`, điền mã bốn chữ số bạn đã chọn vào `LETTER_PASSWORD=`. Không thêm khoảng trắng vào mật khẩu. Có thể để trống `SESSION_SECRET` khi chỉ chạy thử; máy chủ cục bộ sẽ tạo khóa tạm mỗi lần khởi động.
3. Chạy:

```sh
npm test
npm run dev
```

Mở `http://localhost:3000`. Hai lệnh trên không cần cài thư viện npm. Sau khi chỉnh sửa file, dừng bằng Ctrl+C rồi chạy lại `npm run dev` để đóng gói lại.

## Triển khai bằng Cloudflare Workers

Trước khi triển khai, đổi `name` trong `wrangler.jsonc` nếu muốn dùng tên Worker khác. Phiên bản này không phụ thuộc tài khoản ChatGPT; website được triển khai trên tài khoản Cloudflare của bạn và dùng lớp mật khẩu riêng.

```sh
npm install
npm test
npx wrangler login
npm run deploy
```

Lệnh triển khai sẽ tự chạy bước build và trả về đường link website. Tiếp theo thiết lập hai bí mật trên máy chủ:

```sh
npx wrangler secret put LETTER_PASSWORD
npx wrangler secret put SESSION_SECRET
```

Ở lệnh đầu, nhập mật khẩu bốn chữ số bạn muốn dùng. Ở lệnh thứ hai, nhập một chuỗi ngẫu nhiên dài; có thể tạo chuỗi đó trên máy bạn bằng:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Không dán các giá trị bí mật vào mã nguồn hoặc README. Trang chỉ cho đăng nhập khi đã có đủ cả hai bí mật; trong khoảng chưa cấu hình đủ, máy chủ trả thông báo đang chuẩn bị. Lệnh `wrangler secret put` áp dụng giá trị vào Worker đang triển khai.

Cũng có thể kết nối repository GitHub với Workers Builds. Dùng tên Worker khớp `wrangler.jsonc`, thư mục gốc `./`, để trống Build command và dùng Deploy command `npm run deploy`; bước build đã được khai báo trong cấu hình Wrangler. Thêm hai bí mật vào phần Variables and Secrets của Worker.

## Đổi lời tâm sự và giao diện

- Sửa nội dung trong `content/letter.json`. Mỗi phần tử có `text` là một đoạn; `title` là nhãn nhỏ phía trên. Phần tử có `interlude: true` là đoạn chuyển ý “Còn một điều nữa!”.
- Sửa màu ở đầu `assets/style.css`: `--paper`, `--pink`, `--red`, `--ink`.
- Sửa tốc độ nảy và lấp lánh trong các khối `@keyframes` và thuộc tính `animation`.
- Sau khi sửa, chạy `npm test`, rồi `npm run deploy`. Không sửa trực tiếp `dist/worker.js`; file đó được tạo lại mỗi lần build.

## Cách bảo vệ nội dung

Mật khẩu được kiểm tra ở máy chủ. Người chưa đăng nhập không tải được nội dung thư từ API. Phiên có hạn 2 giờ, cookie dùng HttpOnly, Secure và SameSite=Strict. Khép thư xóa cookie trên trình duyệt. Giới hạn thử mật khẩu theo IP nằm trong bộ nhớ từng Worker, không phải bộ đếm phân tán. Các file nội dung và mã máy chủ không được phục vụ như tài nguyên tĩnh.

## Tài liệu chính thức

- [GitHub Pages là dịch vụ website tĩnh](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
- [Cấu hình Wrangler](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Thiết lập bí mật trên Cloudflare Workers](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Kết nối Git và cấu hình Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

Bản xuất này không thay đổi website ChatGPT Site đã tạo trước đó.
