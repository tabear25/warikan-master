# Warikan Master — 割り勘マスター

グループ旅行・食事の割り勘を簡単に管理できる Web アプリケーション。  
支払った人がその場で自分のスマホから入力し、最後にボタンひとつで「誰が誰にいくら払えばいいか」を自動計算します。
旅行のスケジューリングも可能です。

## 主な機能

- **イベント作成** — イベント名・合言葉・メンバー名・種類（旅行 / 食事 / その他）を設定。旅行は日程も設定できる
- **合言葉で参加** — メンバーは合言葉を入力するだけでアクセス（ユーザー登録不要）。共有用の URL と QR コードも表示できる
- **最近開いたイベント** — ホーム画面に直近 6 件の履歴を表示（この端末のブラウザにだけ保存）
- **支払い記録** — 誰が・いくら・何に支払ったかを随時入力し、あとから編集・削除もできる。金額欄は `1200+800` のような四則演算（全角も可）を受け付ける
- **柔軟な割り勘** — 対象メンバーをその都度選び、均等 / 比率 / 金額指定のいずれかで配分
- **自分の設定** — イベントごとに「自分」を設定すると、支払いの支払者が自動で自分になり、精算画面で自分の送金が強調される
- **支払いの検索・絞り込み** — キーワードとメンバーで支払い一覧を絞り込む
- **自動精算** — 最小回数の送金リストを算出するグリーディアルゴリズム。各送金をタップすると金額の内訳を表示
- **部分精算** — 旅行前にホテル代・飛行機代だけ先に精算するなど、選んだ支払いだけを先に精算（残りはあとでまとめて精算）
- **送金済みチェック** — 送金リストの各行にチェックを付け、送金の進み具合をグループ全員で共有
- **受け取り方の希望** — 銀行振込 / PayPay / 現金 / どれでも を登録し、送金リストに表示（手段の種別だけを保存し、口座番号や PayPay ID は保存しない）
- **精算の確定と取り消し** — 確定すると支払い・メンバーの変更をロック。合言葉を知っていれば誰でも取り消せる
- **精算結果の共有** — テキストのコピー、CSV / 画像の書き出し、端末の共有メニュー
- **旅行スケジュール** — 旅行タイプのイベントで宿泊・移動・その他の予定を管理。URL から OGP（タイトル・画像）を取得し、予定から支払いへワンタップで変換
- **ダークモード / ホーム画面への追加** — ライト・ダークの切り替えと PWA マニフェスト
- **管理者パネル** — ID/PW 認証付き。全イベントの一覧・削除、メンバーの追加・削除、精算状態の変更
- **Android アプリ版** — 同じバックエンドに接続するネイティブアプリ（React Native / Expo）。詳細は [モバイルアプリ（Android）](#モバイルアプリandroid) を参照

## 技術スタック

| レイヤー | 技術 |
|---------|------|
| フロントエンド | React 18, TypeScript, Tailwind CSS, shadcn/ui |
| バックエンド | Express 5 (Node.js) |
| データベース | Turso / libSQL (@libsql/client + Drizzle ORM)。ローカルは SQLite ファイルにフォールバック |
| ルーティング | wouter (hash-based) |
| データ取得 | TanStack React Query v5 |
| バリデーション | Zod + drizzle-zod |
| ビルド | Vite 7, esbuild |
| テスト | Vitest, supertest |
| モバイル | React Native (Expo SDK 52), React Navigation |

## 前提条件

- **Node.js** `^20.19.0` または `>=22.12.0`（Vite 7 の要件。CI と Docker イメージは Node 20）
- **npm** >= 9

## セットアップ

```bash
# リポジトリをクローン
git clone https://github.com/tabear25/warikan-master.git
cd warikan-master

# 依存パッケージをインストール
npm install

# 環境変数ファイルを作成し、ADMIN_USERNAME と ADMIN_PASSWORD を埋める（未設定だと起動しない）
cp .env.example .env

# 開発サーバーを起動（起動時に migrations/ を自動適用）
npm run dev
```

起動後 `http://localhost:5000` でアクセスできます。`TURSO_*` を空のままにすると、ローカルの SQLite ファイル（`data.db`）にデータを保存します。

## npm スクリプト

| コマンド | 説明 |
|---------|------|
| `npm run dev` | 開発サーバー起動（Express + Vite HMR） |
| `npm run build` | 本番ビルド（`dist/` に出力） |
| `npm start` | 本番サーバー起動 |
| `npm run check` | TypeScript 型チェック |
| `npm test` | vitest でテストを実行 |
| `npm run db:generate` | `shared/schema.ts` の変更から `migrations/` を生成 |
| `npm run db:push` | スキーマを DB へ直接反映（**使い捨てのローカル DB 専用**。下記の注意を読むこと） |

> **`db:push` の注意**
>
> スキーマの適用は、通常は**サーバ起動時の自動マイグレーション**が行います（`server/index.ts`）。
> 手順として `db:push` を実行する必要はありません。
>
> `drizzle-kit push` はスキーマを直接反映する一方で、適用済みを記録する `__drizzle_migrations`
> テーブルを更新しません。そのため一度でも打つと、次回の起動時マイグレーションが
> 「まだ適用していない」と判断して同じ `ALTER TABLE` を流し、`duplicate column name` で
> **サーバが起動しなくなります**。
>
> 特に、`.env` に本番 Turso の認証情報を入れた状態で打つと本番 DB がこの状態になります。
> スキーマを変えたいときは `npm run db:generate` でマイグレーションを作ってください。

テストは `shared/split`（配分）、`server/settlement`（精算・部分精算）、`client/src/lib`（書き出し・電卓入力・スケジュール）、`tests/api`（API の結合テスト）を対象にしています。コンポーネントテストと E2E テストはありません。

## 本番デプロイ

本番は **Render**（Docker ランタイム）で動かしています。設定は [deploy/render.yaml](deploy/render.yaml) と [deploy/Dockerfile](deploy/Dockerfile)、手順とデータ永続化（Turso）の設定は [deploy/README.md](deploy/README.md) を参照してください。

- `autoDeploy` が有効なので、追跡ブランチへの push で自動的に再デプロイされます。
- 起動時に `migrations/` が本番 DB へ自動適用されます。スキーマ変更を含むコミットを push すると、そのまま本番 Turso にマイグレーションが流れます。
- `ADMIN_*` と `TURSO_*` は Render のダッシュボードで設定します（リポジトリには置きません）。

ローカルで本番ビルドを確認する場合は次のとおりです。

```bash
npm run build
npm start
```

`dist/index.cjs` が Express サーバー、`dist/public/` が静的ファイルです。  
ポートはデフォルト `5000`（`PORT` 環境変数で変更可能）。

## 環境変数

| 変数名 | デフォルト | 説明 |
|--------|-----------|------|
| `PORT` | `5000` | サーバーのリッスンポート |
| `NODE_ENV` | — | `development` で Vite HMR 有効、`production` で静的ファイル配信 |
| `TURSO_DATABASE_URL` | — | Turso/libSQL の接続 URL（`libsql://...`）。本番でのデータ永続化に使用 |
| `TURSO_AUTH_TOKEN` | — | Turso の認証トークン |
| `DB_PATH` | `data.db` | `TURSO_*` 未設定時に使うローカル SQLite ファイルのパス |
| `ADMIN_USERNAME` | — | 管理者ユーザー名（**必須**）。`admin` などの推測されやすい値は拒否 |
| `ADMIN_PASSWORD` | — | 管理者パスワード（平文・8文字以上）。起動時にメモリ上で bcrypt ハッシュ化 |
| `ADMIN_PASSWORD_HASH` | — | 管理者パスワードの bcrypt ハッシュ。`ADMIN_PASSWORD` の代わりに使える（両方あれば `ADMIN_PASSWORD` を優先） |

## 管理者ログイン

管理者アカウントは環境変数 `ADMIN_USERNAME` と `ADMIN_PASSWORD`（8文字以上、または `ADMIN_PASSWORD_HASH`）から読み込みます。`admin` や `password` のような推測されやすい値や未設定の状態ではサーバー起動時にエラーとなり起動を中止します（詳細は `.env.example` を参照）。

管理者 API の認証はセッションではなく、リクエストヘッダー `x-admin-username` / `x-admin-password` で行います。

## モバイルアプリ（Android）

`mobile/` ディレクトリに **React Native（Expo）製の Android アプリ**があります。Web 版と同じ Express バックエンドに HTTP で接続するため、サーバー側のコードは変更不要です（React Native の `fetch` は CORS の制約を受けません）。

UI はネイティブで再実装していますが、割り勘の配分ロジック（`splitYen`）や金額表示などのロジックは Web 版と揃えています。バックエンドの URL は **別オリジン**になるため、`EXPO_PUBLIC_API_BASE` 環境変数で接続先を指定します。

> 旅行スケジュール・部分精算・送金済みチェックは **Web 版のみ**の機能です。アプリでも残りの精算は正しく表示されますが、先に精算した支払いに印は付かず、編集・削除するとサーバーの 400 エラーで止まります。残タスクは [docs/mobile-todo.md](docs/mobile-todo.md) と [docs/roadmap.md](docs/roadmap.md) の Phase 3 を参照してください。

### セットアップ

```bash
cd mobile
npm install

# 接続先バックエンドを設定（例：Render のデプロイ URL）
cp .env.example .env
#  .env を編集: EXPO_PUBLIC_API_BASE=https://<service>.onrender.com
```

> Android エミュレータから開発マシン上のローカルサーバー（`npm run dev`）に接続する場合は
> `EXPO_PUBLIC_API_BASE=http://10.0.2.2:5000` を使います。

### 開発（Expo）

```bash
cd mobile
npx expo start            # QR を Expo Go で読み取る、または `a` で Android エミュレータ起動
npm run typecheck         # TypeScript 型チェック
```

`EXPO_PUBLIC_*` はビルド時にインライン化されるため、`.env` を変更したら Expo を再起動してください。

### Android アプリ（APK / AAB）のビルド

ビルドプロファイルは [mobile/eas.json](mobile/eas.json) にあり、どちらも接続先を本番（`https://warikan-master.onrender.com`）に固定しています。

| プロファイル | 出力 | 用途 |
|---------|------|------|
| `preview` | APK | 手元の端末に直接インストールする個人配布用 |
| `production` | AAB | Google Play への提出用 |

```bash
cd mobile

# A) EAS Build（クラウドビルド、Expo アカウントが必要）
npx eas-cli@latest build --platform android --profile preview

# B) ローカルビルド（要 Android Studio / SDK）
npx expo prebuild --platform android   # android/ プロジェクトを生成
#  → Android Studio で開く、または ./android/gradlew assembleRelease
```

Windows では `mobile/build-apk.ps1` が A) の手順（Expo へのログインと `preview` ビルド）をまとめて実行します。ただし、スクリプト内のポータブル Node のパスは作者の環境に固定されています。

アプリアイコンは `mobile/assets/`（`icon.png` / `adaptive-icon.png`）に配置済みで、パッケージ名は `com.warikan.master`（`mobile/app.json`）です。

### mobile/ の npm スクリプト

| コマンド | 説明 |
|---------|------|
| `npm start` | Expo 開発サーバー起動 |
| `npm run android` | Android エミュレータ/実機で起動 |
| `npm run typecheck` | TypeScript 型チェック（`tsc --noEmit`） |

## プロジェクト構成

```
warikan-master/
├── client/                  # フロントエンド
│   ├── index.html
│   ├── public/              # PWA マニフェスト・アイコン・OGP 画像・カテゴリアイコン
│   └── src/
│       ├── App.tsx          # ルーティング定義
│       ├── index.css        # Tailwind + カラーパレット
│       ├── components/      # shadcn/ui + スケジュールタブ・予定ダイアログなど
│       ├── pages/
│       │   ├── home.tsx           # ホーム（参加 / 作成 / 最近開いたイベント）
│       │   ├── create-event.tsx   # イベント作成
│       │   ├── event.tsx          # イベント詳細（支払い / 精算 / スケジュール）
│       │   ├── help.tsx           # 使い方ガイド・FAQ
│       │   ├── admin.tsx          # 管理者パネル
│       │   └── not-found.tsx      # 404
│       ├── hooks/
│       └── lib/             # 電卓入力・書き出し・スケジュール・履歴・「自分」の記憶
├── server/                  # バックエンド
│   ├── index.ts             # Express エントリポイント（起動時に migrate() を実行）
│   ├── routes.ts            # API ルート
│   ├── storage.ts           # DB アクセス（Drizzle ORM）。DB 操作はすべてここを通す
│   ├── settlement.ts        # shared/ の精算ロジックを再エクスポート
│   ├── auth.ts              # 管理者認証（環境変数の読み込み・検証）
│   ├── ogp.ts               # OGP 取得（SSRF 対策つき）
│   ├── vite.ts              # Vite 開発サーバー統合
│   └── static.ts            # 本番静的ファイル配信
├── shared/
│   ├── schema.ts            # DB スキーマ + Zod バリデーション
│   ├── split.ts             # 支払いの配分（均等 / 比率 / 金額指定）
│   └── settlement.ts        # 精算（送金リスト算出・部分精算）
├── migrations/              # drizzle-kit が生成したマイグレーション（起動時に自動適用）
├── tests/                   # API の結合テスト（supertest）
├── script/build.ts          # 本番ビルド（Vite + esbuild）
├── deploy/                  # Render 用の Dockerfile・render.yaml・デプロイ手順
├── docs/                    # ロードマップ・旅行機能の要件・モバイルの残タスク
├── mobile/                  # Android アプリ（React Native / Expo）
│   ├── app.json             # Expo 設定（アプリ名 / package / Android）
│   ├── eas.json             # EAS Build のプロファイル（preview / production）
│   ├── build-apk.ps1        # APK のクラウドビルド（Windows 用）
│   ├── assets/              # アプリアイコン
│   ├── src/
│   │   ├── App.tsx          # プロバイダ構成 + ナビゲーション
│   │   ├── api/             # HTTP クライアント（EXPO_PUBLIC_API_BASE）
│   │   ├── screens/         # Home / Create / Event / Admin / Help
│   │   ├── components/      # 共通 UI・支払いモーダル・トースト
│   │   ├── lib/             # 型・割り勘ロジック・通貨整形（shared/ の写し。変更時は同期する）
│   │   └── theme/           # カラートークン + ライト/ダーク
│   └── .env.example         # EXPO_PUBLIC_API_BASE
├── .env.example             # サーバーの環境変数の雛形
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── vite.config.ts
└── drizzle.config.ts
```

## API エンドポイント

### 管理者

`/api/admin/login` 以外は、ヘッダー `x-admin-username` / `x-admin-password` が必要です。

| メソッド | パス | 説明 |
|---------|------|------|
| POST | `/api/admin/login` | 管理者ログイン |
| GET | `/api/admin/events` | 全イベントの一覧 |
| PATCH | `/api/admin/events/:id/settlement` | 精算状態の変更（運用用） |
| POST | `/api/admin/events/:id/members` | メンバー追加 |
| DELETE | `/api/admin/events/:id/members/:memberId` | メンバー削除 |
| DELETE | `/api/admin/events/:id` | イベント削除 |

### イベント・メンバー

| メソッド | パス | 説明 |
|---------|------|------|
| POST | `/api/events` | イベント作成 |
| POST | `/api/events/join` | 合言葉でイベントに参加 |
| GET | `/api/events/:id` | イベント情報取得 |
| PATCH | `/api/events/:id` | イベントの種類・日程の変更 |
| GET | `/api/events/:id/members` | メンバー一覧 |
| POST | `/api/events/:id/members` | メンバー追加（精算前のみ） |
| PATCH | `/api/events/:id/members/:memberId` | 受け取り方の希望の変更（精算後も可） |

### 支払い

| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/api/events/:id/payments` | 支払い一覧 |
| POST | `/api/events/:id/payments` | 支払い追加（`scheduleItemId` を渡すとスケジュール項目と紐づける） |
| PATCH | `/api/events/:id/payments/:paymentId` | 支払い編集 |
| DELETE | `/api/events/:id/payments/:paymentId` | 支払い削除 |

先に精算した支払いは、部分精算を取り消すまで編集・削除できません（400）。

### スケジュール（旅行タイプのみ）

| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/api/events/:id/schedule` | 予定一覧 |
| POST | `/api/events/:id/schedule` | 予定追加 |
| PATCH | `/api/events/:id/schedule/:itemId` | 予定編集 |
| DELETE | `/api/events/:id/schedule/:itemId` | 予定削除 |
| POST | `/api/ogp` | URL から OGP（タイトル・説明・画像）を取得 |

### 精算

| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/api/events/:id/settlement` | 精算結果計算（残りの精算 + 先に精算した分） |
| POST | `/api/events/:id/partial-settlements` | 部分精算（選んだ支払いだけ先に精算） |
| DELETE | `/api/events/:id/partial-settlements/:partialId` | 部分精算の取り消し |
| GET | `/api/events/:id/transfer-checks` | 送金済みチェックの一覧 |
| PUT | `/api/events/:id/transfer-checks` | 送金済みチェックの ON / OFF |
| POST | `/api/events/:id/settle` | 精算確定 |
| POST | `/api/events/:id/unsettle` | 精算確定の取り消し |

`/settlement` の `transfers` / `balances` は、**まだ精算していない支払い（残り）** だけから計算した値です。先に精算した分は `partialSettlements[]` に区切りごとに入ります。送金リストは保存せず、毎回支払いから計算します。