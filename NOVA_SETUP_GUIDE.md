# NOVA MESSENGER — Полная инструкция по настройке и сборке

## 1. Firebase-проект и конфигурация
- Проект уже подключён в Web-конфигурации (`firebase-applet-config.json`, Project ID: `protean-mile-rc70r`).
- Для Android скопируйте `app/google-services.json.example` в `app/google-services.json` и вставьте значения Android-приложения `com.nova.messenger` из Firebase Console (Project Settings -> Your apps -> Add Android app + SHA-1/SHA-256).
- Деплой правил и функций:
  ```bash
  firebase deploy --only firestore:rules,firestore:indexes,storage,functions
  ```

## 2. GIPHY API (серверный прокси)
- Не встраивайте `GIPHY_API_KEY` в APK или клиентский код.
- Для Web-сервера (`server.ts`) добавьте `GIPHY_API_KEY` в AI Studio Secrets / переменные окружения.
- Для Firebase Cloud Functions установите секрет:
  ```bash
  firebase functions:secrets:set GIPHY_API_KEY
  ```

## 3. Google OAuth и Android SDK
- Укажите Web Client ID из Firebase Authentication (Google provider) в `app/src/main/res/values/strings.xml` (`default_web_client_id`).
- Требуются JDK 17 и Android SDK 35 (`compileSdk = 35`, `minSdk = 26`).

## 4. STUN / TURN для WebRTC
- Базовый STUN: `stun:stun.l.google.com:19302`.
- Для обхода строгих корпоративных NAT разверните `coturn` и задайте `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` в секретах сервера / Cloud Functions.

## 5. Сборка APK / AAB и GitHub Actions
- Локально: `gradle assembleDebug` или `gradle assembleRelease bundleRelease`.
- Через GitHub Actions (`.github/workflows/build-apk.yml`): добавьте в GitHub Repository Secrets переменные `GOOGLE_SERVICES_JSON_BASE64`, `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
