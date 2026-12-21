# Audio credits（音樂來源與授權）

2026-12-20 起換成三首免版權音樂（OpenGameArt）：

| 檔案 | 用在哪 | 曲名／作者 | 授權 |
| --- | --- | --- | --- |
| `title-theme.mp3` | 選單頁（index.html） | "grassland"（Indie Meditations FREE Music Pack）— Yanni Ziangos a.k.a. YannZ，https://opengameart.org/content/indie-meditations-free-music-pack | CC BY 4.0 |
| `home-theme.mp3` | 寵物窩、孵化室、小舖 | "Relaxed Village" — jocolloman (Joseph Collard)，https://opengameart.org/content/relaxed-village（已剪輯為循環版本） | CC BY 4.0 |
| `forest-theme.mp3` | 迷宮探索（棋盤） | "Medieval: The Old Tower Inn" — RandomMind，https://opengameart.org/content/medieval-the-old-tower-inn | CC0 |

CC BY 4.0：https://creativecommons.org/licenses/by/4.0/ 。兩首 CC BY 的曲子要在遊戲裡標註作者（選單頁右下的版本字旁會放製作名單）。
剪輯：三首統一到約 -20 LUFS；Relaxed Village、Old Tower Inn 用 20 毫秒交叉淡化接循環點。原檔與母帶在美術組的專案資料夾 music/。

`conservatory-theme.mp3`、`loft-theme.mp3` 是 Demo 原有的原創合成循環「葉間晨光」（玻璃花房）和「月下搖籃曲」（月光閣樓）。遊戲改成只留一間房後不再播放，等 tools/build-gas.mjs 拿掉這兩個檔名後再刪。

音效：沿用 Demo，`web/audio.js` 裡用 Web Audio 即時合成，沒有外部音檔。
