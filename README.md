# Chord Studio

コードを選ぶとピアノとベースが付いてくる作曲アプリ。

**公開ページ: https://tsuyo39-glitch.github.io/chord-studio/**

仕様は [SPECIFICATION.md](SPECIFICATION.md)。

```sh
npm install
npm run dev        # http://localhost:5180
npm test
npm run typecheck
npm run lint
npm run build
```

`main` にプッシュすると GitHub Pages へ自動で公開される。

## インストール

- **Mac / Windows (Chrome)**: アドレスバー右端のインストールボタン
- **iPhone (Safari)**: 共有ボタン →「ホーム画面に追加」

一度開けばオフラインでも動く。曲は各ブラウザの中に保存される。

## 構成

- `src/model/` — 曲データ、コード理論、保存（React に依存しない）
- `src/audio/` — 音源と再生
- `src/ui/` — 画面

## 素材のクレジット

ピアノ音源: [Salamander Grand Piano](https://github.com/Tonejs/audio/tree/master/salamander) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。A2〜A5 の 13 音を使用し、再生時に音程を変えて間の音を補っている。
