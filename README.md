# Chord Studio

コードを選ぶとピアノとベースが付いてくる作曲アプリ。仕様は [SPECIFICATION.md](SPECIFICATION.md)。

```sh
npm install
npm run dev        # http://localhost:5180
npm test
npm run typecheck
npm run lint
npm run build
```

## 構成

- `src/model/` — 曲データ、コード理論、保存（React に依存しない）
- `src/audio/` — 音源と再生
- `src/ui/` — 画面

## 素材のクレジット

ピアノ音源: [Salamander Grand Piano](https://github.com/Tonejs/audio/tree/master/salamander) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。A2〜A5 の 13 音を使用し、再生時に音程を変えて間の音を補っている。
