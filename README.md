# Sky Eye interactive mock

A one-page site with a working phone in the middle that shows the Sky Eye app. Open `index.html` in Chrome, Edge or Firefox. You don't need a server, but you do need internet for the service photos (ImageKit) and the icons (Google Fonts).

## What's real and what's dummy
- **From the app:** the screens, the strings (`js/strings.js`, generated from `lib/l10n/*.arb` in English, Hindi and Odia), the five palettes, the Outfit font and logo (`assets/`), the 9 services and their photos, the 3D drone (`js/drone.js`, ported from `lib/core/widgets/drone_3d.dart`) and the splash sky (`js/sky.js`, ported from `shaders/sky.frag`).
- **Pricing:** `SE.quote` in `js/data.js` follows `public.fill_price` in the Supabase schema.
- **Dummy:** crews, rates, bookings, saved items and the signed-in user. The APK has the booking flow and Bookings tab too, but books only real crews, and none are listed yet; Saved and online payment are a preview of the next stage. Sign-in accepts any number and any 6-digit code.

## Links to a screen
`index.html#show=explore&theme=deepTeal&lang=or`
- `show`: splash, welcome, login, home, explore, service, book, bookings, saved, profile, pilot
- `theme`: eucalyptus, oatMilk, vintageRose, deepTeal, monochrome
- `lang`: en, hi, or

## Keeping it in step with the app
- Strings changed: run the snippet below from the project root to regenerate `js/strings.js`.
  ```
  python -c "import json;o={l:{k:v for k,v in json.load(open(f'lib/l10n/app_{l}.arb',encoding='utf-8')).items() if not k.startswith('@')} for l in ['en','hi','or']};open('mock/js/strings.js','w',encoding='utf-8').write('/* App strings, generated from lib/l10n/app_{en,hi,or}.arb. Regenerate rather than edit by hand. */\nwindow.SE_STRINGS = '+json.dumps(o,ensure_ascii=False,indent=0)+';\n')"
  ```
- Drone model or splash flight changed: update `js/drone.js` and `flight()` in `js/app.js` to match.
- Services, palettes or pricing settings changed: update `js/data.js`.

## Hosting
This folder is published on its own to the GitHub repo `LostRunes/sky-eye-mock`, so it can be hosted with GitHub
Pages (Settings > Pages > Deploy from a branch > `main`, folder `/ (root)`). Any static host works: there's no
build step. To publish changes from the app project:
```
git subtree push --prefix mock https://github.com/LostRunes/sky-eye-mock.git main
```
