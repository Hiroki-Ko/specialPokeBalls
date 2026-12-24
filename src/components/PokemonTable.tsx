import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { OshaboEntry, BallType, PokemonMaster } from '../types'
import { getPokemon, displayName, spriteUrl } from '../utils/pokemon'
import { ballImageUrl } from '../utils/ballImages'
import { kanaRowOf } from '../utils/kana'
import type { SortColumn, SortState } from '../App'

interface Props {
  entries: OshaboEntry[]
  onSelect: (entry: OshaboEntry) => void
  sort: SortState
  onSortColumnClick: (column: SortColumn) => void
  onToggleBall: (entry: OshaboEntry, ballType: BallType) => void
  /**
   * 編集モード(デフォルトOFF)。ONの間だけボールアイコンのタップで入手済み/未入手を切り替えられ、
   * 一括切替スイッチも表示される。OFFの間はボールアイコンをタップしても何も切り替わらず、
   * 行全体のクリック(詳細画面を開く)として扱われる。スクロール中の誤タップ防止のため。
   */
  editMode: boolean
  /** 対象エントリのオシャボ11種すべてを一括で入手済み(true)/未入手(false)に切り替える */
  onBulkToggle: (entry: OshaboEntry, makeAllObtained: boolean) => void
  /** 画面上部に固定表示されるタイトル・絞り込み欄の実測の高さ(px)。一覧見出しをその直下に固定するために使う */
  headerOffset: number
  /** 描画済みの行数が増えるたびに呼ばれる(一覧の高さが変わるため、ジャンプボタンの表示判定をやり直す用) */
  onRenderedCountChange?: () => void
}

function SortIndicator({ column, sort }: { column: SortColumn; sort: SortState }) {
  if (!sort || sort.column !== column) return null
  return <span className="ml-1 text-xs">{sort.direction === 'asc' ? '▲' : '▼'}</span>
}

function BallIcons({
  entry,
  onToggleBall,
  size,
  editMode,
}: {
  entry: OshaboEntry
  onToggleBall: (entry: OshaboEntry, ballType: BallType) => void
  size: string
  /** false の間はボタンではなく表示のみ(タップは行のクリック=詳細表示に流れる) */
  editMode: boolean
}) {
  const imgClass = (status: string) =>
    `${size} object-contain transition ${status === '入手済み' ? 'opacity-100' : 'opacity-30 grayscale'}`

  return (
    <div className="flex flex-wrap gap-1">
      {entry.ballStatuses.map((bs) =>
        editMode ? (
          <button
            key={bs.ballType}
            type="button"
            title={`${bs.ballType}: ${bs.status}(クリックで切り替え)`}
            onClick={(e) => {
              e.stopPropagation()
              onToggleBall(entry, bs.ballType)
            }}
            className="shrink-0 rounded hover:ring-2 hover:ring-indigo-300"
          >
            <img src={ballImageUrl(bs.ballType)} alt={bs.ballType} loading="lazy" className={imgClass(bs.status)} />
          </button>
        ) : (
          <img
            key={bs.ballType}
            src={ballImageUrl(bs.ballType)}
            alt={bs.ballType}
            title={`${bs.ballType}: ${bs.status}`}
            loading="lazy"
            className={`shrink-0 rounded ${imgClass(bs.status)}`}
          />
        ),
      )}
    </div>
  )
}

/**
 * 一括切替モード専用。対象ポケモンのオシャボ11種すべてを一括で入手済み/未入手に切り替えるスイッチ。
 * 全種入手済みの場合のみON表示、それ以外(未入手のみ・一部だけ入手済み)はOFF表示。
 * OFF→ON: 全種を入手済みに、ON→OFF: 全種を未入手に戻す。
 */
function BulkToggleSwitch({
  entry,
  onBulkToggle,
}: {
  entry: OshaboEntry
  onBulkToggle: (entry: OshaboEntry, makeAllObtained: boolean) => void
}) {
  const allObtained = entry.ballStatuses.every((bs) => bs.status === '入手済み')
  return (
    <button
      type="button"
      role="switch"
      aria-checked={allObtained}
      title={allObtained ? 'クリックで全て未入手に戻す' : 'クリックで全種を入手済みにする'}
      onClick={(e) => {
        e.stopPropagation()
        onBulkToggle(entry, !allObtained)
      }}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
        allObtained ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
          allObtained ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

/** PC表示専用。フォルム名がある場合は()内を強制的に2行目へ折り返す(横に長くなり過ぎるのを防ぐ) */
function PokemonNameCell({ pokemon, fallback }: { pokemon: PokemonMaster | undefined; fallback: string }) {
  if (!pokemon) return <span className="truncate">{fallback}</span>
  if (!pokemon.formName) return <span className="truncate">{pokemon.name}</span>
  return (
    <span className="block leading-tight">
      <span className="block truncate">{pokemon.name}</span>
      <span className="block truncate text-xs text-gray-500 dark:text-gray-400">({pokemon.formName})</span>
    </span>
  )
}

/** Tailwindの`sm`(640px)以上かどうか。表(PC)とカード(スマホ)のどちらか一方だけを描画するために使う */
const DESKTOP_QUERY = '(min-width: 640px)'
function subscribeDesktop(callback: () => void) {
  const mql = window.matchMedia(DESKTOP_QUERY)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  )
}

/** 一覧を最初に描画する行数と、1回に追加する行数 */
const INITIAL_RENDER_COUNT = 40
const RENDER_STEP = 80

interface RowHandlers {
  onSelect: (entry: OshaboEntry) => void
  onToggleBall: (entry: OshaboEntry, ballType: BallType) => void
  onBulkToggle: (entry: OshaboEntry, makeAllObtained: boolean) => void
}

interface RowProps extends RowHandlers {
  entry: OshaboEntry
  editMode: boolean
}

/**
 * 1行ずつをmemo化している。検索を消して全件表示に戻すときなど、すでに表示済みの行は
 * (entryオブジェクトが同一なら)再描画されず、新しく現れる行だけが作られる。
 */
const DesktopRow = memo(function DesktopRow({ entry, editMode, onSelect, onToggleBall, onBulkToggle }: RowProps) {
  const pokemon = getPokemon(entry.pokemonId)
  return (
    <tr
      data-national-no={pokemon?.nationalNo}
      data-kana-row={pokemon ? kanaRowOf(displayName(pokemon)) : undefined}
      className="cursor-pointer border-b border-gray-100 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/60"
      onClick={() => onSelect(entry)}
    >
      <td className="py-2 pr-2">{pokemon?.nationalNo ?? '?'}</td>
      <td className="py-2 pr-2">
        {pokemon && (
          <img
            src={spriteUrl(pokemon)}
            alt=""
            loading="lazy"
            className="h-20 w-20 object-contain"
            onError={(e) => {
              e.currentTarget.style.visibility = 'hidden'
            }}
          />
        )}
      </td>
      <td className="py-2 pr-2">
        <PokemonNameCell pokemon={pokemon} fallback={`(不明: ${entry.pokemonId})`} />
      </td>
      {editMode && (
        <td className="py-2 pr-2">
          <BulkToggleSwitch entry={entry} onBulkToggle={onBulkToggle} />
        </td>
      )}
      <td className="py-2 pr-2">
        <BallIcons entry={entry} onToggleBall={onToggleBall} size="h-10 w-10" editMode={editMode} />
      </td>
    </tr>
  )
})

const MobileCard = memo(function MobileCard({ entry, editMode, onSelect, onToggleBall, onBulkToggle }: RowProps) {
  const pokemon = getPokemon(entry.pokemonId)
  return (
    <div
      data-national-no={pokemon?.nationalNo}
      data-kana-row={pokemon ? kanaRowOf(displayName(pokemon)) : undefined}
      // 画面外のカードは描画・レイアウトを省略させる(高さは概算。実測で自動補正される)
      className="cursor-pointer border-b border-gray-100 py-3 [contain-intrinsic-size:auto_96px] [content-visibility:auto] dark:border-gray-800"
      onClick={() => onSelect(entry)}
    >
      <div className="flex items-center gap-3">
        {pokemon && (
          <img
            src={spriteUrl(pokemon)}
            alt=""
            loading="lazy"
            className="h-14 w-14 shrink-0 object-contain"
            onError={(e) => {
              e.currentTarget.style.visibility = 'hidden'
            }}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs text-gray-500">No.{pokemon?.nationalNo ?? '?'}</div>
          <div className="truncate font-medium">{pokemon ? displayName(pokemon) : `(不明: ${entry.pokemonId})`}</div>
        </div>
        {editMode && <BulkToggleSwitch entry={entry} onBulkToggle={onBulkToggle} />}
      </div>

      <div className="mt-2">
        <BallIcons entry={entry} onToggleBall={onToggleBall} size="h-6 w-6" editMode={editMode} />
      </div>
    </div>
  )
})

/**
 * 3.2 一覧表示。No./ポケモンの見出しクリックで並び替え(デフォルト→昇順→降順→デフォルト)。
 * sm以上では表形式、それ未満(スマホ幅)ではカード形式で表示し、オシャボ画像が1行に収まるようにする。
 * メモは一覧では表示せず(詳細画面で確認・編集する)、その分の幅をポケモン名・オシャボ画像に充てている。
 */
export default function PokemonTable({
  entries,
  onSelect,
  sort,
  onSortColumnClick,
  onToggleBall,
  editMode,
  onBulkToggle,
  headerOffset,
  onRenderedCountChange,
}: Props) {
  const isDesktop = useIsDesktop()

  // 親(App)は毎回新しい関数を渡してくるため、そのままだと行のmemoが効かない。
  // 最新の関数をrefに保持し、行には変わらない中継関数を渡す。
  const handlersRef = useRef<RowHandlers>({ onSelect, onToggleBall, onBulkToggle })
  useLayoutEffect(() => {
    handlersRef.current = { onSelect, onToggleBall, onBulkToggle }
  })
  const stableSelect = useCallback((entry: OshaboEntry) => handlersRef.current.onSelect(entry), [])
  const stableToggleBall = useCallback(
    (entry: OshaboEntry, ballType: BallType) => handlersRef.current.onToggleBall(entry, ballType),
    [],
  )
  const stableBulkToggle = useCallback(
    (entry: OshaboEntry, makeAllObtained: boolean) => handlersRef.current.onBulkToggle(entry, makeAllObtained),
    [],
  )

  // 段階描画: 全件(463匹)を一度に作ると、検索を消して全件表示に戻るときなどに画面が固まる。
  // まず先頭だけを描画し、残りは少しずつ(1フレームごとに)追加する。
  // 件数が減ったときは、すでに描画済みの行を作り直さないよう、上限だけを引き下げる。
  const [limit, setLimit] = useState(INITIAL_RENDER_COUNT)
  if (entries.length < limit && limit > INITIAL_RENDER_COUNT) {
    setLimit(Math.max(INITIAL_RENDER_COUNT, entries.length))
  }
  const renderCount = Math.min(entries.length, limit)
  useEffect(() => {
    if (renderCount >= entries.length) return
    const id = window.setTimeout(() => setLimit((l) => l + RENDER_STEP), 0)
    return () => window.clearTimeout(id)
  }, [renderCount, entries.length])
  const onRenderedCountChangeRef = useRef(onRenderedCountChange)
  useLayoutEffect(() => {
    onRenderedCountChangeRef.current = onRenderedCountChange
  })
  useEffect(() => {
    onRenderedCountChangeRef.current?.()
  }, [renderCount])
  const renderedEntries = renderCount < entries.length ? entries.slice(0, renderCount) : entries

  if (entries.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-gray-500">
        該当するポケモンがありません。絞り込み条件を確認してください。
      </p>
    )
  }

  const stickyStyle = { top: headerOffset }
  const thBase = 'sticky z-10 bg-white py-2 pr-2 dark:bg-gray-900'
  const sortableThBase = `${thBase} cursor-pointer select-none hover:text-gray-700 dark:hover:text-gray-200`

  return (
    <>
      {/* sm以上: 表形式 */}
      {isDesktop ? (
        <table className="w-full table-fixed border-collapse text-sm">
          <colgroup>
            <col className="w-10" />
            <col className="w-24" />
            <col className="w-40" />
            {editMode && <col className="w-14" />}
            <col />
          </colgroup>
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500 dark:border-gray-700">
              <th className={sortableThBase} style={stickyStyle} onClick={() => onSortColumnClick('nationalNo')}>
                No.
                <SortIndicator column="nationalNo" sort={sort} />
              </th>
              <th className={thBase} style={stickyStyle}></th>
              <th className={sortableThBase} style={stickyStyle} onClick={() => onSortColumnClick('name')}>
                ポケモン
                <SortIndicator column="name" sort={sort} />
              </th>
              {editMode && (
                <th className={thBase} style={stickyStyle}>
                  一括
                </th>
              )}
              <th className={thBase} style={stickyStyle}>
                オシャボ進捗
              </th>
            </tr>
          </thead>
          <tbody>
            {renderedEntries.map((entry) => (
              <DesktopRow
                key={entry.id}
                entry={entry}
                editMode={editMode}
                onSelect={stableSelect}
                onToggleBall={stableToggleBall}
                onBulkToggle={stableBulkToggle}
              />
            ))}
          </tbody>
        </table>
      ) : (
        // sm未満(スマホ幅): カード形式。オシャボ画像はカード全幅を使い1行に収める
        <div>
          <div
            className="sticky z-10 flex items-center gap-4 border-b border-gray-200 bg-white py-2 text-xs text-gray-500 dark:border-gray-700 dark:bg-gray-900"
            style={stickyStyle}
          >
            <button
              type="button"
              className="cursor-pointer select-none"
              onClick={() => onSortColumnClick('nationalNo')}
            >
              No.
              <SortIndicator column="nationalNo" sort={sort} />
            </button>
            <button type="button" className="cursor-pointer select-none" onClick={() => onSortColumnClick('name')}>
              ポケモン
              <SortIndicator column="name" sort={sort} />
            </button>
          </div>

          {renderedEntries.map((entry) => (
            <MobileCard
              key={entry.id}
              entry={entry}
              editMode={editMode}
              onSelect={stableSelect}
              onToggleBall={stableToggleBall}
              onBulkToggle={stableBulkToggle}
            />
          ))}
        </div>
      )}
    </>
  )
}
