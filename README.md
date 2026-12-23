**Türkçe** · [English](README.en.md)

# Hayalet Otel

![Hayalet Otel](assets/img/cover.webp)

1-4 kişilik 3D korku oyunu. Karanlık bir otelde kanıt topla, hayaletin kim olduğunu bul ve onu uğurla. O da seni arıyor.

## Bir gece nasıl geçer

1. Lobideki raftan alet al ve en soğuk odayı bul. Hayalet orada yaşar.
2. Altı kanıt türünden üçünü topla. Hangi üçü olduğu, on hayaletten hangisi olduğunu söyler.
3. Günlükten hayaleti seç, resepsiyondaki zili çal.
4. Parlayan üç eşyayı hayaletin odasındaki çembere götür ve duayı oku.

Akıl sağlığı karanlıkta düşer. Azaldıkça avlar sıklaşır. Işıklar titreyince saklan: dolaba gir, nefesini tut ya da köşeyi dönüp kapıyı kapat. Yakalanan ruh olur, av bitince bir arkadaşı onu kaldırabilir.

## Neler var

- **On hayalet:** Her birinin üç kanıtı ve ayrı bir huyu var. Kimi kapılarla oynar, kimi koşanı duyar, kimi avda arkadaşının kılığına girer.
- **Yedi alet:** Alan ölçer, termometre, mor ışık, ruh radyosu, defter, kamera ve tütsü.
- **Her gece yeni otel:** Kat planı, eşyalar ve hayaletin odası her seferinde değişir. İki otel boyu, üç zorluk, elektrik kesintisi ve tek alet seçenekleri.
- **Yedi gece:** Giderek zorlaşan bir sefer, gece başına beş yıldız.
- **Günün oteli:** O gün herkes aynı otelde, aynı hayaletin peşinde.

## Kimlerle

- Tek başına ya da botlarla.
- Aynı cihazda bölünmüş ekranla 2 kişi.
- Çevrimiçi odalarda 4 kişiye kadar. Gece sürerken de katılabilirsin.

## Tuşlar

- **Klavye:** WASD yürü, Shift koş, E kullan, F alet, Q alet değiştir, R fener, J günlük, 1-0 hayalet seç.
- **Oyun kolu:** Sol çubuk yürü, LT koş, A kullan, RT alet, LB alet değiştir, B fener, Y günlük.
- **Dokunmatik:** Solda sürükleyip yürü, sağdaki düğmeleri kullan.

Tuşlar oyunda ekranda yazar, atamaları ve parlaklığı Ayarlar'dan değiştirebilirsin.

## Geliştiriciler için

Derleme gerekmez, statik dosyalardır. game.cayadev.com'da SDK sitenin kendisinden gelir. SDK yoksa oyun yalnız çevrimdışı açılır.

Yerelde çalıştırmak için klasörü bir yerel sunucuyla aç: `npx serve .`

Testler (Node 20+): `npm test`. `GAMECAYADEV_PATH` ortam değişkeni site deposunu gösterirse `cayagame.json` sitenin denetleyicisinden de geçer.

| Dosya | İş |
|---|---|
| `js/map.js` | Kat planı üretimi, yol bulma, görüş |
| `js/sim.js` | Aletler, kanıtlar, hayalet, av, ayin, botlar, anlık görüntü |
| `js/world.js` | Odalar, eşyalar ve ışık haritası |
| `js/ghost.js` | On hayaletin görünüşü |
| `js/star.js` | Tizemi ve Kovaru: model, duruş, yüz ifadesi |
| `js/view.js` | Kameralar, fenerler, izler |
| `js/game.js` | Seçenekler, gösterge, günlük, yedi gece, başarımlar |
| `js/kit/` | Ortak altyapı: menü, ağ, giriş, ses, 3D sahne |
| `tools/` | Plan üretimini ve bot gecelerini ölçen betikler |

[Tizemi](https://github.com/CaYatur/Tizemi) ve [Kovaru](https://github.com/CaYatur/Kovaru) kendi kıyafetleriyle oynanabilir. Modelleri yalnız gerekince iner.

Görseller ve sesler kodla üretilir. Kullanılanlar: [three.js](https://threejs.org) (MIT), [Geist](https://vercel.com/font) (SIL OFL 1.1).

## Lisans

Kod MIT, ayrıntı için `LICENSE` dosyasına bak. Tizemi ve Kovaru karakterleri (`assets/star`) © Çağan Turgut, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.tr). Modeller bu oyun için hafifletildi.
