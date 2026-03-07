# Converting IronTrack Gym to Android APK

This document explains how to convert the IronTrack Gym PWA into an Android APK with offline capabilities using Trusted Web Activity (TWA).

## Prerequisites

- Node.js and npm installed
- Android Studio (for testing)
- JDK 8 or higher
- Google Play Console developer account ($25 one-time fee)

## Building the PWA

1. Run the build process to generate PWA assets:
```bash
npm run pwa-build
```

2. The build will create a `dist/` directory with:
   - `index.html` - Main application entry point
   - `manifest.json` - PWA manifest file
   - `sw.js` - Service worker for offline functionality
   - `icon-192.png` and `icon-512.png` - App icons
   - Bundled assets in the `assets/` folder

## Setting up Trusted Web Activity (TWA)

### Step 1: Install Bubblewrap

```bash
npm install -g @bubblewrap/cli
```

### Step 2: Initialize Bubblewrap Project

```bash
cd dist
bubblewrap init --manifest=https://yourdomain.com/manifest.json
```

### Step 3: Update Asset Links

Generate digital asset links to verify domain ownership:

```bash
bubblewrap generate-signed-apk
```

### Step 4: Build the APK

```bash
bubblewrap build
```

This will create an `app-release-signed.aab` file (Android App Bundle) or APK file.

## Offline Functionality Features

### Data Storage
- IndexedDB for storing user data locally
- Service worker caches static assets
- Automatic sync when online

### Sync Behavior
- When online: Data is synchronized with the server
- When offline: Operations are queued and executed when connection is restored
- Visual indicators show online/offline status and pending operations

### Conflict Resolution
- Timestamp-based conflict detection
- Server data takes precedence for critical fields
- Operations are retried automatically

## Configuration Settings

The application stores the following settings locally:
- Last sync timestamp
- Pending operations queue
- User preferences

## Testing Offline Functionality

1. Build and install the APK on an Android device
2. Open the app and add some data while online
3. Turn off Wi-Fi/mobile data
4. Verify that the app continues to function
5. Re-enable internet connection
6. Verify that queued operations are synced automatically

## Troubleshooting

### Service Worker Not Registering
- Ensure the app is served over HTTPS in production
- Check browser console for service worker errors

### Sync Issues
- Check the sync status indicator in the top-right corner
- Verify internet connectivity
- Check browser console for error messages

### Installation Issues
- Ensure the domain is properly verified with Digital Asset Links
- Check that the PWA manifest meets Google Play requirements

## Updating the Application

To update the application:
1. Make changes to the source code
2. Run `npm run pwa-build`
3. Rebuild the APK using Bubblewrap
4. Upload the new APK/AAB to Google Play Console

## Security Considerations

- The application does not store sensitive credentials locally
- All authentication happens through the server
- Data encryption is handled by the browser's IndexedDB implementation
- Use HTTPS for production to ensure secure communication