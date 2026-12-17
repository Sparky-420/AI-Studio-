# Empaquetado Android Studio y Generación de APK — Poleana: Lecumberri

El proyecto Android Studio ya está generado y sincronizado en la carpeta `android/` (`com.lecumberri.poleana`).

## Opción 1: Abrir y compilar en Android Studio (Local)
1. Abre **Android Studio** y selecciona **Open** sobre la carpeta `android/`.
2. Espera a que Gradle sincronice las dependencias (JDK 17 + Android SDK 34).
3. Para generar el APK instalable:
   - Menú **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - El archivo generado estará en:
     `android/app/build/outputs/apk/debug/app-debug.apk`
4. Si realizas cambios en el código web (`src/`), ejecuta antes:
   ```bash
   npm run android:sync
   ```
   O directamente para compilar el APK desde terminal (requiere JDK 17 + Android SDK):
   ```bash
   npm run android:apk
   ```

## Opción 2: Compilar el APK automáticamente en GitHub Actions
Se incluyó el flujo `.github/workflows/android-apk.yml`, que compila `./gradlew assembleDebug` en la nube y publica el archivo `poleana-lecumberri-debug-apk` (`app-debug.apk`) listo para descargar desde la pestaña **Actions** de GitHub.
