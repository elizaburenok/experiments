# Гайд: анимация стопки карт в пространстве счёта

Документ описывает **полный цикл**, реализованный в прототипе «Account card stack space»: появление формы добавления карты из‑за панели и стека, **3D‑переворот** в виртуальную карту, **сжатие и смещение** «летающей» оболочки до позы верхней карты в стопке и синхронное **раскрытие** панели/стека. Ниже — согласованная «история решений» в виде рабочей спецификации.

Детальная разработка сценария «выезд за панелью → расширение без артефактов» вынесена в отдельный документ: [`smooth-card-emerge-from-behind.md`](./smooth-card-emerge-from-behind.md). Здесь она кратко суммирована, чтобы гайд был самодостаточным.

---

## 1. Цель UX в одном абзаце

Пользователь видит маленькую карточку‑форму, **выезжающую из области стека** и оказывающуюся визуально **позади** панели счёта; затем форма **расширяется** и перекрывает счёт. После отправки карта **переворачивается** (лицевая → выпущенная виртуальная), **уменьшается** до размеров банковской карты в композиции и **опускается** в слот стопки; панель и превью стека **возвращаются** без «призрачного» текста поверх формы.

---

## 2. Состояния и таймлайн (высокий уровень)

| Фаза | `data-phase` / флаг | Что происходит |
|------|---------------------|----------------|
| Закрыто | диалог не открыт | Стек + панель в покое. |
| Ввод | `entry`, форма открыта | `@keyframes add-card-form-emerge` на `.form`. По необходимости панель/стек **гаснут** и оверлей **поднимается** по z-index. |
| Успех | `success` | Flip на `.flipInner`, параллельно — **move** на `.form` и **zoom** на `.flipScene`. Радиус `.cardBack` совпадает со стопкой (`--rounding-card-popout`). Панель/стек **проявляются** с задержкой. |
| Завершение | диалог закрыт после таймаута | В площадке включается **новая карта** в стопке (`hasAddedCard`); первичная карта слегка **отодвигается** назад (scale + фильтр). |

Код формы: `components/AddCardForm/AddCardFormDialog.tsx` (`isSuccessPhase` → `data-phase` на `.dialog` и `.form`).

---

## 3. Фаза входа: `add-card-form-emerge`

**Файл стилей:** `components/AddCardForm/AddCardFormDialog.module.css`.

### 3.1 Идеи, зафиксированные в keyframes

1. **Масштаб не «ползёт»** во время вертикального выезда маленькой карточки: до ключевого кадра держится `scale(0.48)`, затем **один** сегмент расширения до `scale(1)`.
2. **Один главный рост** до финала; с **99%** до **100%** — удержание без изменения transform (важно для JS‑синхронизации).
3. **69,95%** — последняя точка «маленькой карты» перед расширением; с этим процентом связаны:
   - подъём оверлея **над** панелью в площадке;
   - старт плавного скрытия панели/стека (см. playground CSS).

### 3.2 Синхронизация с JavaScript

В `AddCardFormDialog.tsx`:

- `DEMO_MOTION_TRANSFORM_SETTLE_RATIO = 0.99` — момент, когда **закончилось** расширение (`scale(1)`), до запуска демо‑автозаполнения.
- Подъём слоя диалога `data-layer='front'`: `duration × 0.99 + 48ms` после открытия (чтобы форма оказалась поверх панели после расширения).

В `AccountSummary.playground.tsx`:

- `ADD_CARD_EXPANSION_START_RATIO = 0.6995` — задержка **до** подъёма оверлея над панелью; **обязан** совпадать с процентом начала расширения в `@keyframes`.

Подробные правила z-index и fade панели — в [`smooth-card-emerge-from-behind.md`](./smooth-card-emerge-from-behind.md).

### 3.3 Кнопки действий

Класс `.actions` получает отдельную анимацию `add-card-actions-enter` с задержкой от `--add-card-actions-enter-delay` (после ~99% длительности открытия + 48ms), чтобы кнопки не появлялись **во время** роста карточки.

---

## 4. Фаза успеха: переворот и посадка в стопку

После сабмита включается `data-phase='success'`. Диалог получает `data-phase='success'`, форма — тоже.

### 4.1 3D‑сцена

- `.flipScene`: `perspective`, `perspective-origin: 58% 50%` — лёгкая «театральность» переворота.
- `.flipInner`: `transform-style: preserve-3d`, анимация **`add-card-success-flip`** — поворот от `rotateY(0)` к `rotateY(-180deg)` за `--motion-add-card-success-flip-duration`.
- Лицевая и обратная грань: `backface-visibility: hidden`; тыл `rotateY(180deg)` заранее.

### 4.2 Скругление обратной стороны

`.cardBack` фиксирует **`border-radius: var(--rounding-card-popout)`** — те же числа и токен, что у **`BankCard`** в стопке; отдельной анимации радиуса нет, скругление визуально «едет» только вместе с масштабом через **`add-card-success-settle-zoom`** на `.flipScene`.

### 4.3 Параллельная хореография «форма + масштаб сцены»

После задержки в **`--motion-add-card-success-flip-duration`** одновременно:

| Элемент | Keyframes | Смысл |
|---------|-----------|--------|
| `.form` | `add-card-success-settle-move` | Вертикальный путь: 0 → подъём (−82px) → плато → финал `translateY(var(--motion-add-card-stack-flying-translate-y))` (−18px). |
| `.form ... .flipScene` | `add-card-success-settle-zoom` | `scale(1)` → **`0.65`** (плато) → финал `var(--motion-add-card-stack-flying-scale)` (совпадает с картой в стопке). |

**Плато 38%–60%** общей длительности choreography (`add-card-success-settle-*`) даёт паузу в «поднятой» позиции перед финальным опусканием — удобно читать момент **раскрытия** панели (см. ниже).

### 4.4 Когда начинается «спуск» вниз

В TS задано `SUCCESS_DESCEND_START_RATIO = 0.6` — доля от **`--motion-add-card-success-choreography-duration`**, отсчитываемая **после** окончания flip. В этот момент вызывается колбэк `onSuccessDescendStart` (если передан): полезно для дополнительной синхронизации с родителем.

### 4.5 Длительность до `onSuccessComplete`

`getAddCardSuccessDurationMs()` складывает:

1. `--motion-add-card-success-flip-duration`
2. `--motion-add-card-success-choreography-duration`
3. `--motion-add-card-success-teardown-padding-ms` (буфер после анимаций перед размонтированием/сбросом)

При `prefers-reduced-motion: reduce` — укороченный путь без анимаций (см. конец CSS‑модуля формы).

---

## 5. Размещение `placement='stack'` и z-index диалога

В `AddCardFormDialog.module.css` для `[data-placement='stack']`:

- В обычном режиме диалог позиционируется **внутри** `overlayLayer` композиции (absolute, inset 0).
- В фазе **`success`** у диалога принудительно **`z-index: 50`** — летающая карта **ниже** `.panelShell` (100), но **выше** стека (0), чтобы карта «заходила» под панель счёта, оставаясь над превью стека.

Это согласуется с классами площадки `.addCardOverlayUnderPanel` / `.addCardOverlayAbovePanel` в `AccountSummary.playground.module.css`.

---

## 6. Площадка: панель, стек, оверлей

**Файлы:** `AccountSummary.tsx`, `AccountSummary.module.css`, `AccountSummary.playground.tsx`, `AccountSummary.playground.module.css`.

- **Стек:** `.stackSlot`, `z-index: 0`.
- **Оверлей:** `.overlayLayer`, baseline без классов — под панелью; с `.addCardOverlayAbovePanel` — `101` на фазе расширения формы.
- **Панель:** `.panelShell`, `z-index: 100`.

**Скрытие при открытии формы:** `account-backdrop-conceal-stack` / `account-backdrop-conceal-panel` с тем же `--motion-add-card-open-duration` и синхронным стартом fade с **69,95%**.

**Показ в фазе success:** `account-backdrop-reveal` с задержкой `--motion-add-card-success-panel-reveal-delay` (в `tokens/global.css` это flip + 38% choreography — момент «усадки» летающей карты близок к проявлению хрома).

**Сдвиг панели:** при открытии add-card корень получает лёгкий `translateY(var(--spacing-account-add-card-shift-y))` через `.panelMotion`.

---

## 7. Итоговая карта в стопке (DOM после успеха)

В playground после `onSuccessComplete`:

- Рендерится `.addedStackCard` (z-index 3) с теми же визуальными токенами, что и тыл формы: `var(--color-add-card-issued-surface)`, граница, spotlight.
- **Поза** задаётся `translateY(var(--motion-add-card-stack-card-translate-y))` и `scale(var(--motion-add-card-stack-card-scale))` — **те же значения**, что и `--motion-add-card-stack-flying-*` в конце `add-card-success-settle-*`, чтобы hand-off был непрерывным.
- Базовая карта `.primaryStackCard` уменьшается (`scale(0.96)` + лёгкий filter), радиус компенсируется через локальное переопределение `--rounding-card-popout`, чтобы не появились артефакты по краям при scale.

---

## 8. Токены движения (`tokens/global.css`)

Имеет смысл править **только здесь** общие длительности и величины посадки (остальные анимации ссылаются на переменные или дублируют их смысл в комментариях).

| Переменная | Назначение |
|------------|------------|
| `--motion-add-card-open-duration` | Длительность `add-card-form-emerge` и conceal панели/стека в open. |
| `--motion-add-card-success-flip-duration` | Длительность 3D‑flip. |
| `--motion-add-card-success-choreography-duration` | Move + zoom (после flip). |
| `--motion-add-card-success-panel-reveal-delay` | Когда начать проявление панели/стека в success. |
| `--motion-add-card-success-reveal-duration` | Длительность проявления opacity. |
| `--motion-add-card-success-teardown-padding-ms` | Пауза перед `onSuccessComplete`. |
| `--motion-add-card-stack-card-translate-y` / `scale` | Финальная поза **в стопке** и зеркало для flying hand-off. |
| `--motion-add-card-stack-flying-translate-y` / `scale` | Обычно равны stack-*; конечная поза летающей оболочки. |

**Важно:** fallback в TS для open duration (например `2200` в парсере playground) должен быть **согласован** с актуальным значением токена, иначе таймер z-index и CSS разъедутся.

---

## 9. Чеклист при любой правке анимации

1. Изменили процент в `add-card-form-emerge` (старт расширения / финал scale) → обновить **`ADD_CARD_EXPANSION_START_RATIO`**, **`DEMO_MOTION_TRANSFORM_SETTLE_RATIO`**, при необходимости keyframes conceal.
2. Изменили плато/спуск в `add-card-success-settle-*` → проверить **`SUCCESS_DESCEND_START_RATIO`** и **`--motion-add-card-success-panel-reveal-delay`** (если смысл «когда показывать панель» должен остаться).
3. Поменяли финальный scale/translate летающей карты → синхронизировать **`--motion-add-card-stack-flying-*`** и **`.addedStackCard`** в playground.
4. Проверить **`prefers-reduced-motion`**: финальные transform должны совпадать по смыслу с обычным концом цепочки.

---

## 10. Карта файлов

| Назначение | Файл |
|------------|------|
| Keyframes формы, flip, success, кнопки | `components/AddCardForm/AddCardFormDialog.module.css` |
| Фазы, тайминги, колбэки, anchor для fixed | `components/AddCardForm/AddCardFormDialog.tsx` |
| Слоты стек / оверлей / панель | `components/AccountSummary/AccountSummary.tsx`, `AccountSummary.module.css` |
| Z-index оверлея, conceal/reveal, стопка с новой картой | `components/AccountSummary/AccountSummary.playground.tsx`, `AccountSummary.playground.module.css` |
| Глобальные токены движения и цветов выпущенной карты | `tokens/global.css` |
| Микроанимация бейджа сети | `components/AddCardForm/CardNumberBrandBadge.module.css` |

---

## 11. Связанные материалы

- [`smooth-card-emerge-from-behind.md`](./smooth-card-emerge-from-behind.md) — углублённо про z-index, «призрак» панели и правила keyframes выезда/расширения.

Этого набора достаточно, чтобы воспроизвести или перенести сценарий «стопка в пространстве счёта» в другой экран с теми же инвариантами непрерывности и синхронизации.
