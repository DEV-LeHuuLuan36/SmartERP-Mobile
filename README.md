# SmartERP Mobile

SmartERP Mobile là ứng dụng mobile hỗ trợ vận hành ERP tại hiện trường: quản lý
tồn kho, nhập/xuất vật tư, chấm công bằng GPS và nhận thông báo vận hành. Thiết
kế **offline-first** giúp người dùng vẫn ghi nhận nghiệp vụ khi mạng yếu hoặc
mất mạng, sau đó đồng bộ dữ liệu khi kết nối trở lại.

> Phạm vi dự án không bao gồm AI. Các nghiệp vụ được xây dựng bằng form rõ ràng,
> SQLite local và REST API synchronization.

## Tính năng chính

- Đăng nhập và khôi phục phiên bằng AsyncStorage.
- Dashboard tổng quan số liệu ERP.
- Inventory: xem SKU, số lượng tồn, tạo phiếu nhập/xuất và theo dõi pending sync.
- Barcode/QR scanning cho SKU bằng Expo Camera.
- Check-in GPS: lấy tọa độ, tính khoảng cách tới kho/văn phòng và lưu ảnh minh chứng.
- Offline persistence bằng SQLite; sync lên REST API khi online.
- Push notification bằng Firebase Cloud Messaging (FCM), lưu lịch sử notification
  local và hỗ trợ foreground/background/terminated notification flow.
- Redux Toolkit quản lý state tập trung, typed hooks cho TypeScript.

## Kiến trúc

```text
App.tsx
├── ErrorBoundary
├── Redux Provider
├── Navigation
│   ├── Login
│   └── Bottom Tabs
│       ├── Dashboard
│       ├── Inventory
│       ├── Check-in
│       └── Notifications
├── Presentation
│   └── screens / components / theme
├── State
│   └── Redux Toolkit slices + async thunks
├── Local data
│   └── Expo SQLite (offline-first source of truth)
    └── Remote data
        └── Axios REST API → backend/ Express + SQLite
```

### Backend thật

Backend chạy tại cổng `3001`, lưu dữ liệu server trong
`backend/data/server.db` và cung cấp JWT Bearer Authentication:

```text
backend/
├── src/db.ts             # schema, seed và transaction SQLite
├── src/auth.ts           # JWT signing + authMiddleware
├── src/validation.ts     # validate/sanitize input
└── src/server.ts         # Express routes, Helmet, CORS
```

### Cấu trúc thư mục

```text
.
├── App.tsx
├── index.ts
├── app.json
├── android/
│   ├── app/build.gradle
│   └── gradle.properties
├── docs/
│   └── RELEASE_GUIDE.md
└── src/
    ├── components/          # UI dùng lại, ErrorBoundary, scanner modal
    ├── config/              # env và warehouse/app config
    ├── database/            # SQLite schema, migrations, CRUD
    ├── navigation/          # Stack/Bottom Tabs
    ├── screens/              # Login, Dashboard, Inventory, Check-in, FCM
    ├── services/             # Axios API và Firebase Messaging
    ├── store/                # Redux store, slices, typed hooks
    ├── theme/                # Design tokens: color, spacing, typography
    ├── types/                # ERP domain interfaces
    └── utils/                # geo, logger, validation
└── backend/                  # Express + TypeScript + SQLite REST API
```

## Offline-First flow

```text
User action
   │
   ├── Validate + sanitize input
   │
   ├── Write SQLite transaction
   │      ├── Update products/checkins/logs
   │      └── Mark sync_status = PENDING
   │
   ├── Dispatch Redux state update
   │
   └── Sync thunk
          ├── Read pending records from SQLite
          ├── POST through Axios REST API
          ├── Success → mark SYNCED
          └── Network failure → keep PENDING, retry later
```

SQLite là local source of truth cho thao tác nghiệp vụ. Redux là lớp state
để render UI và điều phối async thunks; REST API là remote synchronization
target, không phải điều kiện bắt buộc để tạo phiếu offline.

## Kiến trúc FCM và ba trạng thái nhận thông báo

Frontend đăng ký FCM Device Token sau khi đăng nhập và gửi token lên Backend
qua `POST /api/devices/token`. Payload notification được lưu local vào SQLite,
Redux cập nhật badge chưa đọc, và mỗi `messageId` chỉ được ghi một lần.

| Trạng thái | Luồng xử lý |
| --- | --- |
| Foreground | `onMessage` lưu SQLite, cập nhật Redux và hiển thị banner ngắn trong app. |
| Background | `setBackgroundMessageHandler` lưu payload; `onNotificationOpenedApp` mở tab Thông báo. |
| Terminated | `getInitialNotification` đọc notification mở app và điều hướng tới tab Thông báo. |

FCM cần `google-services.json` đúng package Android. Đây là client configuration
được Firebase phát hành cho ứng dụng, không thay thế cho Firebase Admin
service-account key; hãy restriction API key theo package/SHA-1 và không đưa
service-account JSON vào repository.

## Tech Stack

| Nhóm | Công nghệ |
| --- | --- |
| Mobile | React Native, Expo SDK 58 |
| Language | TypeScript, strict mode |
| State management | Redux Toolkit, React Redux |
| Navigation | React Navigation Native Stack, Bottom Tabs |
| Local persistence | Expo SQLite, AsyncStorage |
| Network | Axios, REST API |
| Camera | Expo Camera, QR/Barcode scanner |
| Location | Expo Location, foreground GPS |
| Push | Firebase Cloud Messaging (FCM), React Native Firebase |
| Build | Gradle, Android APK/AAB |

Backend:

| Nhóm | Công nghệ |
| --- | --- |
| Runtime | Node.js `>=22.5` |
| API | Express + TypeScript |
| Database | Built-in `node:sqlite` (`backend/data/server.db`) |
| Security | Helmet, CORS, bcryptjs, JWT Bearer |

## Cài đặt trên Windows

Yêu cầu:

- Node.js và npm tương thích với workspace.
- JDK/Android SDK theo Expo/React Native toolchain của dự án.
- Thiết bị Android hoặc emulator để chạy native modules.

```powershell
git clone <repository-url>
cd erp
npm install
npx tsc --noEmit
cd backend
npm install
npm run build
cd ..
```

Chạy dev:

```powershell
npx expo start
```

Với native modules như Firebase Messaging, Camera và Location, ưu tiên development
build/native project thay vì giả định Expo Go có đủ module:

```powershell
npx expo run:android
```

Chạy backend thật ở terminal riêng:

```powershell
cd backend
Copy-Item .env.example .env
npm run dev
```

Hai lệnh khởi động Backend từ thư mục `backend/`:

```powershell
Copy-Item .env.example .env
npm run dev
```

Android Emulator dùng mặc định `http://10.0.2.2:3001/api`. Có thể đổi bằng
`EXPO_PUBLIC_API_BASE_URL` nếu chạy trên thiết bị thật hoặc mạng LAN.

Không chạy `expo prebuild --clean` trong quy trình sửa lỗi/build của dự án.

## Cấu hình môi trường

- Không hardcode API secret, Firebase server key hoặc token trong source.
- Dùng biến môi trường local cho API base URL theo convention của Expo.
- `google-services.json` phải thuộc đúng Firebase Android app và được quản lý
  theo chính sách bảo mật của team.
- Keystore và signing passwords phải đặt ngoài repository; xem
  [`docs/RELEASE_GUIDE.md`](docs/RELEASE_GUIDE.md).

## Phát hành miễn phí 100%

Build APK để QA:

```powershell
cd android
.\gradlew.bat assembleRelease
```

Build AAB (tùy chọn khi cần Android App Bundle):

```powershell
.\gradlew.bat bundleRelease
```

Output:

```text
android\app\build\outputs\apk\release\app-release.apk
android\app\build\outputs\bundle\release\app-release.aab
```

### Firebase App Distribution

1. Mở Firebase Console → App Distribution.
2. Upload `app-release.apk`.
3. Mời tester bằng email; tester cài APK trực tiếp từ lời mời, không cần
   Google Play Console.

### GitHub Releases

Tạo tag portfolio và đính kèm APK:

```powershell
git tag v1.0.0
git push origin v1.0.0
```

Tạo GitHub Release từ tag `v1.0.0`, upload
`android\app\build\outputs\apk\release\app-release.apk`. Không upload keystore,
password, FCM server key hoặc device token.

Chi tiết tạo upload keystore, cấu hình `MYAPP_UPLOAD_*`, versioning và checklist
ASO xem [`docs/RELEASE_GUIDE.md`](docs/RELEASE_GUIDE.md).

### CMake path workaround trên Windows

Không sửa hoặc xóa khối `externalNativeBuild` trong
`android/app/build.gradle`. Project giữ:

```gradle
arguments "-DCMAKE_OBJECT_PATH_MAX=100"
buildStagingDirectory file("D:/c")
```

Nếu gặp lỗi path dài:

1. Checkout ở đường dẫn ngắn, ví dụ `D:\Source_RN\erp`.
2. Giữ `CMAKE_OBJECT_PATH_MAX=100`.
3. Giữ staging directory ngắn như `D:\c`.
4. Chỉ dọn output/intermediate build khi cần, không chạy
   `expo prebuild --clean`.

## Ảnh chụp màn hình & Video Demo

Khu vực placeholder để bổ sung media sau khi chụp:

| Màn hình | Screenshot | Video |
| --- | --- | --- |
| Login | ![Login](docs/screenshots/login.png) | `docs/media/login-demo.mp4` |
| Dashboard | ![Dashboard](docs/screenshots/dashboard.png) | `docs/media/dashboard-demo.mp4` |
| Inventory | ![Inventory](docs/screenshots/inventory.png) | `docs/media/inventory-demo.mp4` |
| Check-in GPS | ![Check-in GPS](docs/screenshots/checkin.png) | `docs/media/checkin-demo.mp4` |
| Notifications | ![Notifications](docs/screenshots/notifications.png) | `docs/media/notifications-demo.mp4` |
| Camera SKU | ![Camera SKU](docs/screenshots/camera.png) | `docs/media/camera-demo.mp4` |

Ảnh trong bảng là ảnh chụp thực tế từ máy ảo Android `flutter_emulator`.
Khi có video thật, đặt video vào `docs/media/` và cập nhật cột Video bằng link
phù hợp. Không commit video build/debug hoặc file chứa token.

## Quality checklist

- [ ] `npx tsc --noEmit` pass.
- [ ] Không có password/token trong log release.
- [ ] SQLite query dùng parameterized values.
- [ ] Input SKU, quantity, note được validate/sanitize.
- [ ] Loading, empty, error state có hiển thị rõ.
- [ ] Nút/input chính có `accessibilityLabel` và `testID`.
- [ ] Test offline, retry sync và restore session.
- [ ] Test camera/location/notification permission trên thiết bị thật.
- [ ] APK signed release được kiểm tra trên emulator/thiết bị thật.
- [ ] APK được phân phối qua Firebase App Distribution hoặc GitHub Release.
