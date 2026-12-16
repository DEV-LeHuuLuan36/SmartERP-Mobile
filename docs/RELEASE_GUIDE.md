# SmartERP Mobile — Release Guide Android (0 đồng)

Tài liệu này hướng dẫn tạo **upload keystore**, cấu hình signing an toàn và build
Android release cho SmartERP Mobile trên Windows. Không chạy
`expo prebuild --clean` trong quy trình này và không chỉnh khối CMake trong
`android/app/build.gradle`.

## 1. Điều kiện trước khi build

- Cài JDK tương thích với phiên bản Android Gradle Plugin của project.
- Mở PowerShell tại thư mục project:

  ```powershell
  cd D:\Source_RN\erp
  ```

- Kiểm tra package và TypeScript:

  ```powershell
  npm install
  npx tsc --noEmit
  ```

- Đảm bảo `google-services.json` đúng với Firebase Android app
  `com.lehuuluan.smarterp` nếu build có Firebase Cloud Messaging.
- Không commit keystore, mật khẩu, token hoặc file signing vào Git.
- Không commit `.env`, database server, Firebase service-account JSON hoặc
  `android/gradle.properties` nếu file đó chứa signing password.

## 2. Tạo upload keystore

Chỉ chạy một lần cho mỗi application identity. Hãy lưu backup keystore ở nơi
được mã hóa; mất upload keystore có thể làm quy trình phát hành bị gián đoạn.

Tạo thư mục secrets ngoài repository:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.smarterp-secrets"
```

Tạo keystore:

```powershell
keytool -genkeypair -v `
  -keystore "$env:USERPROFILE\.smarterp-secrets\smarterp-upload.keystore" `
  -alias smarterp-upload `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000
```

Keytool sẽ hỏi:

- Keystore password
- Key password
- Tên tổ chức và thông tin nhận diện

Nên dùng password riêng cho keystore và key. Không ghi password vào source code
hoặc chat log.

Kiểm tra alias:

```powershell
keytool -list -v `
  -keystore "$env:USERPROFILE\.smarterp-secrets\smarterp-upload.keystore"
```

## 3. Cấu hình Gradle signing

`android/app/build.gradle` đọc các biến sau:

| Property | Ý nghĩa |
| --- | --- |
| `MYAPP_UPLOAD_STORE_FILE` | Đường dẫn keystore, tương đối với `android/` hoặc đường dẫn tuyệt đối |
| `MYAPP_UPLOAD_STORE_PASSWORD` | Password của keystore |
| `MYAPP_UPLOAD_KEY_ALIAS` | Alias, ví dụ `smarterp-upload` |
| `MYAPP_UPLOAD_KEY_PASSWORD` | Password của key |

Khuyến nghị cấu hình ở Gradle user home để không lưu secret trong repository:

`%USERPROFILE%\.gradle\gradle.properties`

Ví dụ PowerShell mở file:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.gradle" | Out-Null
notepad "$env:USERPROFILE\.gradle\gradle.properties"
```

Thêm nội dung sau và thay bằng giá trị thật:

```properties
MYAPP_UPLOAD_STORE_FILE=C:/Users/<username>/.smarterp-secrets/smarterp-upload.keystore
MYAPP_UPLOAD_STORE_PASSWORD=<keystore-password>
MYAPP_UPLOAD_KEY_ALIAS=smarterp-upload
MYAPP_UPLOAD_KEY_PASSWORD=<key-password>
```

Lưu ý:

- Dùng `/` trong đường dẫn Gradle trên Windows để tránh lỗi escape.
- Không thêm file keystore vào `android/app/` nếu không cần thiết.
- Nếu thiếu **bất kỳ** biến `MYAPP_UPLOAD_*` nào, release sẽ fallback sang
  debug signing để build local không bị lỗi. APK fallback này **không được
  dùng để nộp Google Play Console**.
- Trước khi phát hành thật, kiểm tra cả bốn property đều đã được nạp và
  backup keystore thành công.

## 4. Build APK để QA/internal testing

Từ thư mục project:

```powershell
cd D:\Source_RN\erp\android
.\gradlew.bat assembleRelease
```

APK thường nằm tại:

```text
android\app\build\outputs\apk\release\app-release.apk
```

Có thể cài lên thiết bị test:

```powershell
adb install -r .\app\build\outputs\apk\release\app-release.apk
```

## 5. Build AAB (tùy chọn)

Nếu cần tạo Android App Bundle cho môi trường khác:

```powershell
cd D:\Source_RN\erp\android
.\gradlew.bat bundleRelease
```

AAB thường nằm tại:

```text
android\app\build\outputs\bundle\release\app-release.aab
```

Kiểm tra đúng package name, version và signing key. Không dùng debug fallback
cho bản phát hành.

## 6. Phân phối miễn phí

Quy trình dưới đây có chi phí **$0** cho portfolio/internal testing: APK signed
được phân phối trực tiếp qua Firebase App Distribution hoặc GitHub Releases.
Google Play Console không phải điều kiện bắt buộc của quy trình này.

### Firebase App Distribution

1. Mở Firebase Console → App Distribution.
2. Upload file:

   ```text
   android\app\build\outputs\apk\release\app-release.apk
   ```

3. Nhập email tester, ghi release notes và gửi lời mời cài đặt.
4. Tester cài APK trực tiếp từ lời mời Firebase, không cần Play Store.

### GitHub Releases

```powershell
git tag v1.0.0
git push origin v1.0.0
```

Tạo GitHub Release từ tag `v1.0.0` và đính kèm `app-release.apk`. Không upload
keystore, password, FCM server key hoặc device token.

## 7. Versioning và checklist ASO/metadata

### Version

- Tăng `versionCode` cho **mỗi** bản phát hành mới.
- Cập nhật `versionName` theo Semantic Versioning phù hợp, ví dụ `1.0.1`.
- Khi dùng Expo config làm nguồn chính, cập nhật version trong `app.json` và
  kiểm tra lại giá trị native sau lần generate/build được team thống nhất.
- Ghi lại commit/tag tương ứng với AAB đã upload.

### App Store Optimization (ASO)

- [ ] Tên app: SmartERP Mobile.
- [ ] Short description và full description mô tả bài toán ERP, offline-first,
      tồn kho, check-in GPS và thông báo.
- [ ] App icon đúng kích thước, không vi phạm brand guideline.
- [ ] Splash screen có nền và logo rõ trên màn hình sáng/tối.
- [ ] Feature graphic, screenshot điện thoại và video preview đã chuẩn bị.
- [ ] Nội dung store listing đã rà soát tiếng Việt/English terminology.
- [ ] README, release notes và email hỗ trợ chính xác.
- [ ] Privacy/data handling note được chuẩn bị nếu phân phối ra ngoài nhóm tester.

### Android/permission

- [ ] Rà soát `AndroidManifest.xml`: chỉ giữ quyền thực sự dùng.
- [ ] Camera có lý do sử dụng cho quét SKU/chụp biên bản.
- [ ] Location có lý do sử dụng cho check-in GPS; chỉ xin foreground nếu
      không có yêu cầu background.
- [ ] Android 13+ có flow xin `POST_NOTIFICATIONS` cho FCM.
- [ ] Firebase `google-services.json` đúng package và môi trường.
- [ ] Test offline-first, sync pending, logout/login và restore session.
- [ ] Test trên ít nhất một thiết bị Android thật và một emulator có/không có
      Google Play Services.

## 8. CMake trên Windows

Project đã giữ cấu hình CMake hiện tại, gồm:

```gradle
arguments "-DCMAKE_OBJECT_PATH_MAX=100"
buildStagingDirectory file("D:/c")
```

Không chạy `expo prebuild --clean` và không xóa/đổi khối
`externalNativeBuild` để tránh làm mất workaround path-length của Windows.

Nếu gặp lỗi path quá dài khi build:

1. Dùng đường dẫn checkout ngắn, ví dụ `D:\Source_RN\erp`.
2. Giữ `CMAKE_OBJECT_PATH_MAX=100`.
3. Giữ `buildStagingDirectory` ở thư mục ngắn, có quyền ghi, ví dụ `D:\c`.
4. Xóa **chỉ** output build/intermediate theo hướng dẫn team, không xóa
   cấu hình CMake.
5. Chạy lại task Gradle tương ứng.

## 9. Quy trình release đề xuất

1. Tạo branch release và cập nhật changelog.
2. Chạy `npx tsc --noEmit`.
3. Kiểm tra diff, secret scanning và `.gitignore`.
4. Build `assembleRelease` cho QA.
5. Smoke test login, SQLite offline, sync, camera/GPS và FCM.
6. Tăng versionCode/versionName.
7. Build `assembleRelease` bằng upload keystore.
8. Upload APK lên Firebase App Distribution hoặc GitHub Release.
9. Kiểm tra crash, ANR, permission và feedback.
10. Chỉ build/upload AAB khi có nhu cầu App Bundle riêng.

## 10. Kiến trúc release và FCM

```text
React Native + TypeScript
        │
        ├── Redux Toolkit + AsyncStorage
        ├── SQLite local source of truth (offline-first)
        ├── Axios REST sync
        │         │
        │         └── Node.js + Express + SQLite Backend
        │
        └── Firebase FCM
              ├── Foreground: onMessage
              ├── Background: setBackgroundMessageHandler + onNotificationOpenedApp
              └── Terminated: getInitialNotification
```

FCM payload được lưu local theo `messageId` để chống ghi trùng. Device token
được đăng ký lên Backend sau login; token không hiển thị trên UI end-user.
