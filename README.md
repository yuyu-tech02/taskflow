# React + Vite テンプレート

このリポジトリは、Vite 上で React を最小構成で動かすためのスターターです。HMR（ホットリロード）が効いた開発体験と、基本的な ESLint 設定が含まれています。

現在利用できる公式プラグインは次の 2 つです。

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react): [Babel](https://babeljs.io/)（または [rolldown-vite](https://vite.dev/guide/rolldown) では [oxc](https://oxc.rs)）を使って Fast Refresh に対応
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc): [SWC](https://swc.rs/) を使って Fast Refresh に対応

## React Compiler について

現時点では React Compiler は SWC と互換性がありません。進捗は [この issue](https://github.com/vitejs/vite-plugin-react/issues/428) で追跡できます。

## ESLint 設定の拡張

本番運用のアプリを開発する場合は、型情報を用いた lint を有効にする TypeScript の利用を推奨します。TypeScript との統合方法や [`typescript-eslint`](https://typescript-eslint.io) の設定例は、[公式の TS テンプレート](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts)を参照してください。
