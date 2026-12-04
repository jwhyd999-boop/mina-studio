# مينا ستوديو · Mina Studio

**عربي** | [English](#english)

صفحة واحدة: تكتب وصف، تطلع **صورة** بضغطة وتنزّلها. وقسم **فيديو** بيولّد مقطع قصير لما تضيف مفتاح fal.

## المميزات

- **صور مجانية بدون أي مفتاح** — عن طريق Pollinations (موديل flux). مفيش تسجيل ومفيش كارت.
- **تحميل مباشر** للصورة بضغطة واحدة، ومعاها آخر ١٢ عمل محفوظين على جهازك.
- **فيديو قصير (٥ ثواني تقريبًا)** من وصف، عبر fal.ai — بتحط المفتاح مرة واحدة وبيفضل محفوظ في المتصفح.
- واجهة عربية (RTL)، متوافقة مع الموبايل، وضع ليلي تلقائي، وشكل نضيف على طريقة iOS.
- المفاتيح بتتخزن في `localStorage` على جهازك بس، ومبتتبعتش لأي سيرفر غير الخدمة نفسها.

## طريقة التشغيل

الملفات كلها ستاتيك — مفيش build ولا سيرفر:

```bash
# افتحها على طول
open index.html          # أو دبل كليك على الملف

# أو شغّل سيرفر محلي
python3 -m http.server 8080
# ثم افتح http://localhost:8080
```

أو ارفعها على GitHub Pages (Settings → Pages → Branch: main / root) وهتشتغل على `https://<user>.github.io/<repo>/`.

## إضافة مفتاح الفيديو (fal)

1. اعمل حساب على [fal.ai](https://fal.ai) (تسجيل مجاني، والتوليد بيتحسب من رصيد الحساب).
2. من [fal.ai/dashboard/keys](https://fal.ai/dashboard/keys) اعمل مفتاح جديد وانسخه.
3. في الصفحة: زرار الإعدادات (⚙) → الصق المفتاح في خانة **مفتاح fal** → حفظ.
4. ارجع لقسم **فيديو**، اكتب المشهد، واضغط **ولّد الفيديو**.

الموديلات المتاحة:

| الموديل | ملاحظات |
| --- | --- |
| Wan 2.2 (A14B) | متوازن — ٧٢٠p، ٥ ثواني، يدعم المقاسات 1:1 / 16:9 / 9:16 |
| Kling 2.5 Turbo Pro | أعلى جودة، ٥ أو ١٠ ثواني |
| LTX Video | الأسرع والأرخص |

## ملاحظة عن الحد المجاني للصور

Pollinations المجاني بيسمح بصورة واحدة كل **٤٥ ثانية** لكل IP. التطبيق بيقولك كده ويعيد المحاولة لوحده. لو عايز تحد أعلى، اعمل مفتاح مجاني من [enter.pollinations.ai](https://enter.pollinations.ai) وحطه في خانة **مفتاح Pollinations** (اختياري).

## تنبيه عن الفيديو

توليد الفيديو مش مجاني في أي API معروف — كل الخدمات بتخصم من رصيد. fal بيسجل مجانًا لكن التوليد بيتحسب من الرصيد، فمحتاج تشحن مبلغ صغير الأول. الصور هي الجزء المجاني بالكامل.

---

## English

One clean page: type a prompt, get an **image**, download it. A **video** section turns a prompt into a short clip once you add a fal API key.

### Features

- **Free images, no API key** — generated with Pollinations (`flux` model). No signup, no card.
- **One-click download**, plus the last 12 generations kept locally on your device.
- **Short video** (about 5s) from a prompt via fal.ai — paste the key once, it stays in the browser.
- Arabic-first RTL UI, mobile friendly, automatic dark mode, clean iOS-like look.
- Keys live in `localStorage` on your device only and go nowhere except the provider's own API.

### Run it

Everything is static — no build step:

```bash
open index.html                 # or just double-click the file
python3 -m http.server 8080     # or serve it locally
```

GitHub Pages works too: Settings → Pages → Branch `main`, folder `/root`.

### Add the video API key (fal)

1. Create an account at [fal.ai](https://fal.ai) (signup is free; generation is billed from account credit).
2. Create a key at [fal.ai/dashboard/keys](https://fal.ai/dashboard/keys) and copy it.
3. In the page: settings (⚙) → paste into **fal key** → Save.
4. Switch to **Video**, write the scene, press **Generate video**.

Models: Wan 2.2 A14B (balanced, 720p, ~5s), Kling 2.5 Turbo Pro (highest quality, 5/10s), LTX Video (fastest/cheapest).

### Free image limit

Anonymous Pollinations allows one image every **45 seconds** per IP. The app shows the wait and retries automatically. An optional free key from [enter.pollinations.ai](https://enter.pollinations.ai) raises the limit (paste it in settings).

### About free video

No mainstream video-generation API is free: every provider deducts credits. fal signup is free but generation is billed, so a small top-up is needed. Images are the fully free part.

---

Designed by Mina Monir · تصميم مينا منير
