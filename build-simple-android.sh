#!/bin/bash

# Simple Android APK builder script

# Create necessary directories
mkdir -p simple-android-app/bin
mkdir -p simple-android-app/libs

# Compile Java code
javac -source 1.8 -target 1.8 \
  -bootclasspath $ANDROID_HOME/platforms/android-33/android.jar \
  -classpath $ANDROID_HOME/platforms/android-33/android.jar \
  -d simple-android-app/bin \
  simple-android-app/src/main/java/com/irontrack/gym/MainActivity.java

# Create classes.dex
$ANDROID_HOME/build-tools/33.0.2/dx \
  --dex \
  --output=simple-android-app/bin/classes.dex \
  simple-android-app/bin

# Create unsigned APK
$ANDROID_HOME/build-tools/33.0.2/aapt package \
  -f \
  -M simple-android-app/src/main/AndroidManifest.xml \
  -S simple-android-app/src/main/res \
  -A simple-android-app/src/main/assets \
  -I $ANDROID_HOME/platforms/android-33/android.jar \
  -F simple-android-app/bin/app-unsigned.apk \
  simple-android-app/bin

# Sign the APK
$ANDROID_HOME/build-tools/33.0.2/apksigner sign \
  --key-pass pass:android \
  --ks-pass pass:android \
  --ks dist/android.keystore \
  --out simple-android-app/bin/app-debug.apk \
  simple-android-app/bin/app-unsigned.apk

echo "APK built successfully: simple-android-app/bin/app-debug.apk"