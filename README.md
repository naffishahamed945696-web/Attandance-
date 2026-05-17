# Daily Attendance v2.2.1
### by Nfs tech hube solution

A complete offline attendance tracking app built with React Native + Expo.

---

## ⚡ Build APK in 3 Steps (Free — No Android Studio needed)

### Step 1 — Install tools
```bash
npm install -g eas-cli expo-cli
```

### Step 2 — Install dependencies
```bash
cd DailyAttendance
npm install
```

### Step 3 — Login & Build APK
```bash
eas login          # Create free account at expo.dev
eas build -p android --profile preview
```
✅ EAS builds in the cloud. Download link sent to your email in ~5 minutes.

---

## Run on your phone instantly (no build needed)
```bash
npm install
npx expo start
```
Scan the QR code with **Expo Go** app on your Android phone.

---

## Features
- 📋 Attendance tracking (Vacation, Sick, Emergency, Overtime, Holiday)
- 📅 Year view with 12 mini calendars + color filters
- 🗓️ Full month calendar with OT triangle badges
- ⏰ Overtime calculator (Rate × Hours = ₹)
- 📊 Attendance report with date range filter
- 💰 Salary slip portal (mobaseindia.com)
- 🌙 Light / Dark / System theme
- 📆 National & international holidays (2024–2028)
- 📆 Week start day customizable (Sun–Sat)
- 💾 Offline local storage (AsyncStorage)

---

## Project Structure
```
DailyAttendance/
├── App.js          ← Main app (all screens + logic)
├── app.json        ← Expo config + APK settings
├── eas.json        ← Build profiles
├── package.json    ← Dependencies
├── babel.config.js
└── assets/         ← Add icon.png, splash.png here
```

---

## Add App Icon
Place these files in `/assets/`:
- `icon.png` — 1024×1024px
- `splash.png` — 1284×2778px  
- `adaptive-icon.png` — 1024×1024px

---

## APK Location after build
EAS sends download link to your email.
Or run: `eas build:list` to see all builds.

---

## Package Info
- **Package:** com.nfstechhube.dailyattendance
- **Version:** 2.2.1
- **Min Android:** 5.0 (API 21)
