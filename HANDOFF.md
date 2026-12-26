# 引き継ぎメモ

このファイルは my_apps/templates/HANDOFF.template.md から作ったもの。作業の区切りごとに更新する。
CoworkとClaude Codeは会話が別なので、作業の区切りごとにここへ書く。
APIトークンやパスワードは、絶対に書かない（GitHubに載る）。

最終更新: 2026-12-26 / 書いた人: Cowork（Claude）

## 今の状態
- 対象プロジェクト: specialPokeBalls（オシャボ管理。Vite + React 19 + TS + Tailwind v4 / Cloudflare Pages Functions + D1）
- 直近の作業（すべてコミット済み・push済み・本番反映済み。経緯の詳細は PROJECT_LOG.md §13〜§19）:
  - 絞り込みの拡充: タマゴグループ(単一選択)・孵化歩数(9値)を追加。検索はポケモン名・全国No.のみ（ボール名は全員が11種すべて持つため対象外に）。「件」→「匹」、既定の選択肢は「指定なし」。(§16)
  - 絞り込み欄のレイアウト刷新(Claude designの案E): 枠で囲う・枠ごと畳める(畳むと該当匹数とバッジ)・検索を枠の最上部・詳細条件(スマホのみ)は入れ子の枠・編集/メニューはタイトル行右上。(§17)
  - メニュー▼をポップオーバー化(案2): 「登録」「データ」の2グループ、外側タップ・Esc・項目選択で閉じる。絞り込みの▴▾も拡大。(§18)
  - 名前順のときは▲▼でア行→カ行…とジャンプ、それ以外は100番台ジャンプ。ボールのタップは「編集 ON」の間だけ有効(誤タップ防止)。ファビコンはラブボ（自前配信・標準サイズ）。(§14・§15)
  - Legends Z-A(M次元ラッシュ)の gameTitles 抜け20件を補完（異次元ミアレ出現を、やくまんと王国攻略館の2サイトで確認）。Legends ZA付与は173件。(§19)
  - 本番D1のバックアップ/復元手順をClaude Docにまとめた(https://claude.ai/artifact/CtefXLeqGmDLc3tjQEREmk)。バックアップは `npm run d1:backup:remote`。(§14)
- 変更したファイル（直近）: src/components/Toolbar.tsx、src/App.tsx、src/components/PokemonTable.tsx、src/utils/kana.ts、src/utils/pokemon.ts、src/data/pokemonMaster.json、index.html、public/（新アイコン）、SPEC.md、README.md、PROJECT_LOG.md
- テストの結果: `tsc -b`・`vite build`・`oxlint src` は通った。画面はPlaywrightで確認（スマホ390px・PC1100px、APIはモック）。ユーザーのPCの node_modules はWindows用のため、ビルド・lint・Playwrightはソースをクラウドへコピーして実行した。Z-Aタグ追加後の本番D1の表示は、ユーザーが `npm run d1:seed-master:remote` の成功まで確認済み（サイト上の表示確認は未報告）。
- コミット・push: push済み（最新は 55ea98d「Z-Aのタグ抜け対応」。未コミットは HANDOFF.md のみ。2026-12-24 時点でも git status は HANDOFF.md が未追跡のみ）
- 運用ルール: 2026-12-24 から my_apps/CLAUDE.md の共通ルールを適用。作業の始めに HANDOFF.md を読み、終わりに更新する。push と本番D1の変更はユーザーが頼んだときだけ行う。
- 【2026-12-24・未コミット】検索を消して全件表示に戻るときの重さを改善(PROJECT_LOG.md §20)。変更: src/components/PokemonTable.tsx(表/カードの片方だけ描画・行memo化・段階描画)、src/App.tsx(useDeferredValue・仮行の使い回し)、PROJECT_LOG.md。tsc/build/oxlint合格、Playwrightで動作確認済み(本番未反映)。
- 【2026-12-26・未コミット】本番で画面が真っ白になる不具合（5174bcc＝§20の変更が原因）を修正(PROJECT_LOG.md §21)。原因: 仮の行のMapを起動時に1回だけ作っていたが、マスタ(POKEMON_MASTER)はAPI取得後に埋まるため空のまま固定されていた。変更: src/App.tsx（仮の行を必要になったときに作ってキャッシュ）、PROJECT_LOG.md。未登録が大半のデータ(entries:[]・一部登録)でPlaywright再確認済み。**本番は修正版をpushするまで真っ白のまま。**
- 本番D1: マスタ(463件)を `npm run d1:seed-master:remote` で入れ替え済み（Legends ZA 173件）。

## 次にやること
0. [Claude Code] 【最優先】本番が真っ白なので、未コミットの変更（src/App.tsx、PROJECT_LOG.md、HANDOFF.md）を至急コミットして push する（例: 本番で画面が表示されない不具合を修正）。push後、Cloudflareダッシュボード(Workers & Pages → specialpokeballs → Deployments)でビルド成功を確認し、本番を開いて一覧が表示されるか確認する。
1. [Claude Code] （完了済み・push済み 5174bcc）検索を消して全件表示に戻るときの重さを改善した変更(§20)。ただしこれが原因で本番が真っ白になったため、上の0番の修正を push した後に、スマホ実機で検索を消す操作が軽くなったかを確認する。
2. [Cowork] （任意・保留中）スマホで絞り込み枠(特に詳細条件も開いた状態)を開いたままスクロールすると、固定ヘッダーが画面の大部分を占める件。スクロール開始時に枠を自動で畳む案があるが、ユーザーの方針は「とりあえず着手しない」。
3. [Cowork] （任意・保留中）ボールごとの未入手絞り込みが必要になったら、検索欄ではなく別のプルダウンとして追加する方針（§16）。

## 注意点・未解決のこと
- push と本番D1の操作（`npm run d1:*:remote`）は本人が実行する。クラウド側はCloudflareに認証していない。D1 remote が `[code: 10000]` で失敗したら `npx wrangler logout` → `npx wrangler login` を試す（PROJECT_LOG.md の記載どおり）。
- 本番D1のマスタ入れ替え（`d1:seed-master:remote`）の前には、`npm run d1:backup:remote` を取る。
- マスタ(`pokemonMaster.json`)の gameTitles のうちSV・Legends・BDSP・Z-A等は手動パッチで、`generate-pokemon-master.mjs` を再実行すると失われる。再生成するなら再度パッチが必要（PROJECT_LOG.md §10・§11・§19）。
- マスタは進化前の種（孵化できる段階）のみ463種。管理対象外は伝説・幻等（PROJECT_LOG.md §6・§11・§12）。
- 固定ヘッダーの高さ（`headerRef`）に依存するジャンプ処理がある。ヘッダーの構成を変えたら、ジャンプ位置のずれを確認する（§17）。
- Claude designのキャンバス（案の比較用。実装済みなので参照のみ）: https://claude.ai/artifact/PiChJV9K38oM957QDy2pyA

## このプロジェクトの決まり
- 設計判断・経緯・トラブル履歴は PROJECT_LOG.md が正（追記のみ・過去の記述は消さない）。ここには「今の状態」と「次にやること」だけを書く
- 仕様は SPEC.md にある。APIに認証は意図的に実装しない（CLAUDE.md を参照）
- 返信は日本語（英語を使うときは日本語を併記）
- コミットメッセージは日本語で、「何を」「なぜ」を書く

## 履歴（新しい順に1行ずつ）
- [2026-12-26] [Cowork] 本番で画面が真っ白になる不具合を修正（§21）。未コミット
- [2026-12-24] [Cowork] 検索を消して全件表示に戻るときの重さを改善（表/カード両方描画をやめる・行memo化・段階描画・useDeferredValue）。未コミット
- [2026-12-24] [Claude Code] 共通ルール(my_apps/CLAUDE.md)の適用開始。CLAUDE.md・HANDOFF.md・PROJECT_LOG.md を読み直し、[Claude Code] 項目を確認（未実行）
- [2026-12-23] [Cowork] HANDOFF.md に、ここまでの変更・決定・次にやることを記入
- [2026-11-26] [Cowork] Legends Z-Aのタグ抜け20件を補完し、本番D1へ反映（push済み 55ea98d）
- [2026-11-26] [Cowork] メニューをポップオーバー化・絞り込みの▴▾を拡大（案2、push済み）
- [2026-11] [Cowork] 絞り込みの拡充(タマゴグループ・孵化歩数)と、絞り込み欄の案Eレイアウトを実装
