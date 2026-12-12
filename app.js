(() => {
  'use strict';

  /* ==========================================================================
   * 1. 樂理和弦計算引擎（MusicTheory）
   *    12 半音、五度圈、4 種三和弦、標準 6 弦調弦、Close Voicing 轉位演算法
   * ========================================================================== */
  const MusicTheory = (() => {
    const SHARP_NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
    const FLAT_NOTES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

    const ROOT_OPTIONS = [
      { pc: 0, primary: 'C', alt: '', defaultAccidental: 'sharp' },
      { pc: 1, primary: 'C♯', alt: 'D♭', defaultAccidental: 'flat' },
      { pc: 2, primary: 'D', alt: '', defaultAccidental: 'sharp' },
      { pc: 3, primary: 'D♯', alt: 'E♭', defaultAccidental: 'flat' },
      { pc: 4, primary: 'E', alt: '', defaultAccidental: 'sharp' },
      { pc: 5, primary: 'F', alt: '', defaultAccidental: 'flat' },
      { pc: 6, primary: 'F♯', alt: 'G♭', defaultAccidental: 'sharp' },
      { pc: 7, primary: 'G', alt: '', defaultAccidental: 'sharp' },
      { pc: 8, primary: 'G♯', alt: 'A♭', defaultAccidental: 'flat' },
      { pc: 9, primary: 'A', alt: '', defaultAccidental: 'sharp' },
      { pc: 10, primary: 'A♯', alt: 'B♭', defaultAccidental: 'flat' },
      { pc: 11, primary: 'B', alt: '', defaultAccidental: 'sharp' }
    ];

    // 五度圈（順時針：自 12 點鐘方向 C 開始）
    const CIRCLE_OF_FIFTHS = [
      { pc: 0, majorLabel: 'C', minorLabel: 'Am' },
      { pc: 7, majorLabel: 'G', minorLabel: 'Em' },
      { pc: 2, majorLabel: 'D', minorLabel: 'Bm' },
      { pc: 9, majorLabel: 'A', minorLabel: 'F♯m' },
      { pc: 4, majorLabel: 'E', minorLabel: 'C♯m' },
      { pc: 11, majorLabel: 'B', minorLabel: 'G♯m' },
      { pc: 6, majorLabel: 'F♯/G♭', minorLabel: 'E♭m' },
      { pc: 1, majorLabel: 'D♭', minorLabel: 'B♭m' },
      { pc: 8, majorLabel: 'A♭', minorLabel: 'Fm' },
      { pc: 3, majorLabel: 'E♭', minorLabel: 'Cm' },
      { pc: 10, majorLabel: 'B♭', minorLabel: 'Gm' },
      { pc: 5, majorLabel: 'F', minorLabel: 'Dm' }
    ];

    const TRIAD_TYPES = {
      major: {
        id: 'major',
        nameEn: 'Major',
        nameZh: '大三和弦',
        symbol: '',
        formula: '1 - 3 - 5',
        intervals: [0, 4, 7],
        degrees: ['R', '3', '5'],
        roleNames: ['根音', '大三度', '完全五度']
      },
      minor: {
        id: 'minor',
        nameEn: 'Minor',
        nameZh: '小三和弦',
        symbol: 'm',
        formula: '1 - ♭3 - 5',
        intervals: [0, 3, 7],
        degrees: ['R', '♭3', '5'],
        roleNames: ['根音', '小三度', '完全五度']
      },
      diminished: {
        id: 'diminished',
        nameEn: 'Diminished',
        nameZh: '減三和弦',
        symbol: 'dim',
        formula: '1 - ♭3 - ♭5',
        intervals: [0, 3, 6],
        degrees: ['R', '♭3', '♭5'],
        roleNames: ['根音', '小三度', '減五度']
      },
      augmented: {
        id: 'augmented',
        nameEn: 'Augmented',
        nameZh: '增三和弦',
        symbol: 'aug',
        formula: '1 - 3 - ♯5',
        intervals: [0, 4, 8],
        degrees: ['R', '3', '♯5'],
        roleNames: ['根音', '大三度', '增五度']
      }
    };

    // 標準 6 弦調弦（視覺由上至下：第 1 弦高音 E4 → 第 6 弦低音 E2）
    const STANDARD_STRINGS = [
      { stringNumber: 1, openPc: 4, openMidi: 64, label: 'E', gauge: 1.35 },
      { stringNumber: 2, openPc: 11, openMidi: 59, label: 'B', gauge: 1.75 },
      { stringNumber: 3, openPc: 7, openMidi: 55, label: 'G', gauge: 2.2 },
      { stringNumber: 4, openPc: 2, openMidi: 50, label: 'D', gauge: 2.75 },
      { stringNumber: 5, openPc: 9, openMidi: 45, label: 'A', gauge: 3.35 },
      { stringNumber: 6, openPc: 4, openMidi: 40, label: 'E', gauge: 4.0 }
    ];

    // 4 組相鄰三弦組（弦號由小至大：[高音弦, 中音弦, 低音弦]）
    const STRING_SETS = {
      '1-2-3': { id: '1-2-3', label: '1-2-3 弦', strings: [1, 2, 3], orderIndex: 0 },
      '2-3-4': { id: '2-3-4', label: '2-3-4 弦', strings: [2, 3, 4], orderIndex: 1 },
      '3-4-5': { id: '3-4-5', label: '3-4-5 弦', strings: [3, 4, 5], orderIndex: 2 },
      '4-5-6': { id: '4-5-6', label: '4-5-6 弦', strings: [4, 5, 6], orderIndex: 3 }
    };

    const ALL_STRING_SET_IDS = ['1-2-3', '2-3-4', '3-4-5', '4-5-6'];

    // 依據最低音弦（弦號最大那一弦）的級數分類三和弦轉位
    const INVERSIONS = {
      root: {
        id: 'root',
        nameZh: '原位',
        fullLabel: '原位 (Root)',
        bassRole: 'root',
        order: ['root', 'third', 'fifth']
      },
      first: {
        id: 'first',
        nameZh: '第一轉位',
        fullLabel: '一轉 (1st Inv)',
        bassRole: 'third',
        order: ['third', 'fifth', 'root']
      },
      second: {
        id: 'second',
        nameZh: '第二轉位',
        fullLabel: '二轉 (2nd Inv)',
        bassRole: 'fifth',
        order: ['fifth', 'root', 'third']
      }
    };

    const INVERSION_LIST = [INVERSIONS.root, INVERSIONS.first, INVERSIONS.second];
    const ROLE_KEYS = ['root', 'third', 'fifth'];

    function resolveNoteName(pc, rootPc, triadTypeId, accidentalPref, roleIndex) {
      const normalized = ((pc % 12) + 12) % 12;
      if (accidentalPref === 'sharp') return SHARP_NOTES[normalized];
      if (accidentalPref === 'flat') return FLAT_NOTES[normalized];

      const rootMeta = ROOT_OPTIONS[rootPc];
      let useFlat = rootMeta.defaultAccidental === 'flat';

      if (triadTypeId === 'minor' || triadTypeId === 'diminished') {
        if ([1, 6, 8, 11, 4, 9].includes(rootPc)) {
          useFlat = false;
          if (triadTypeId === 'diminished' && roleIndex === 2 && [2, 4, 9].includes(rootPc)) {
            useFlat = true;
          }
        } else {
          useFlat = true;
        }
      } else if (triadTypeId === 'augmented') {
        if (roleIndex === 2 && [0, 2, 5, 7, 10].includes(rootPc)) {
          useFlat = false;
        }
      }

      return useFlat ? FLAT_NOTES[normalized] : SHARP_NOTES[normalized];
    }

    function buildTriad(rootPc, triadTypeId, accidentalPref = 'auto') {
      const safeRoot = ((Number(rootPc) || 0) % 12 + 12) % 12;
      const type = TRIAD_TYPES[triadTypeId] || TRIAD_TYPES.major;

      const tones = type.intervals.map((semitone, idx) => {
        const pc = (safeRoot + semitone) % 12;
        return {
          pc,
          role: ROLE_KEYS[idx],
          roleName: type.roleNames[idx],
          degree: type.degrees[idx],
          noteName: resolveNoteName(pc, safeRoot, type.id, accidentalPref, idx)
        };
      });

      const toneByPc = new Map(tones.map((t) => [t.pc, t]));
      const toneByRole = new Map(tones.map((t) => [t.role, t]));
      const rootName = tones[0].noteName;

      return {
        rootPc: safeRoot,
        rootName,
        type,
        displayName: `${rootName} ${type.nameEn}`,
        shortSymbol: `${rootName}${type.symbol}`,
        tones,
        toneByPc,
        toneByRole
      };
    }

    /**
     * 在指定相鄰三弦組中找出符合 Close Voicing（最大格數差 <= 5）的完整三音指型，
     * 並依最低音弦（弦號最大那一弦）的級數分類為原位 / 第一轉位 / 第二轉位。
     */
    function buildCloseVoicingsForSet(triad, stringSetId, totalFrets) {
      const setInfo = STRING_SETS[stringSetId];
      if (!setInfo) return [];

      // strings = [高音弦, 中音弦, 低音弦(弦號最大)]
      const [highNum, midNum, lowNum] = setInfo.strings;
      const highStr = STANDARD_STRINGS.find((s) => s.stringNumber === highNum);
      const midStr = STANDARD_STRINGS.find((s) => s.stringNumber === midNum);
      const lowStr = STANDARD_STRINGS.find((s) => s.stringNumber === lowNum);

      const shapes = [];

      INVERSION_LIST.forEach((inv) => {
        const lowTone = triad.toneByRole.get(inv.order[0]);
        const midTone = triad.toneByRole.get(inv.order[1]);
        const highTone = triad.toneByRole.get(inv.order[2]);

        for (let fLow = 0; fLow <= totalFrets; fLow++) {
          if ((lowStr.openPc + fLow) % 12 !== lowTone.pc) continue;

          // 由最低音弦嚴格往上堆疊最近的相鄰組成音（密集排列 Close Voicing）
          const midiLow = lowStr.openMidi + fLow;
          const deltaMid = ((midTone.pc - (midiLow % 12)) + 12) % 12;
          const midiMid = midiLow + deltaMid;
          const fMid = midiMid - midStr.openMidi;

          const deltaHigh = ((highTone.pc - (midiMid % 12)) + 12) % 12;
          const midiHigh = midiMid + deltaHigh;
          const fHigh = midiHigh - highStr.openMidi;

          if (fMid < 0 || fMid > totalFrets || fHigh < 0 || fHigh > totalFrets) continue;

          const frets = [fLow, fMid, fHigh];
          const minFret = Math.min(...frets);
          const maxFret = Math.max(...frets);

          // 演算法硬性要求：左手可按壓之密集排列（最大格數差 <= 5 格）
          if (maxFret - minFret > 5) continue;

          shapes.push({
            id: `${setInfo.id}-${inv.id}-${fLow}-${fMid}-${fHigh}`,
            stringSetId: setInfo.id,
            stringSetOrder: setInfo.orderIndex,
            inversion: inv,
            bassRole: lowTone.role,
            minFret,
            maxFret,
            avgFret: (fLow + fMid + fHigh) / 3,
            // 依低音弦 → 中音弦 → 高音弦排列，方便直接連成指型折線
            notes: [
              { stringNumber: lowStr.stringNumber, stringLabel: lowStr.label, fret: fLow, midi: midiLow, tone: lowTone },
              { stringNumber: midStr.stringNumber, stringLabel: midStr.label, fret: fMid, midi: midiMid, tone: midTone },
              { stringNumber: highStr.stringNumber, stringLabel: highStr.label, fret: fHigh, midi: midiHigh, tone: highTone }
            ]
          });
        }
      });

      return shapes;
    }

    /**
     * 依弦組、轉位與把位區間搜尋所有 Close Voicing 指型
     */
    function findCloseVoicings(triad, options) {
      const {
        stringSet = 'all',
        inversion = 'all',
        totalFrets = 15,
        minFret = 0,
        maxFret = totalFrets
      } = options;

      const targetSets = stringSet === 'all' ? ALL_STRING_SET_IDS : [stringSet];
      let shapes = [];

      targetSets.forEach((setId) => {
        shapes = shapes.concat(buildCloseVoicingsForSet(triad, setId, totalFrets));
      });

      // 依轉位篩選（以完整三音指型的最低音級數為準）
      if (inversion !== 'all' && INVERSIONS[inversion]) {
        shapes = shapes.filter((shape) => shape.inversion.id === inversion);
      }

      // 標記是否完整落在把位框選範圍內
      shapes.forEach((shape) => {
        shape.inFretRange = shape.minFret >= minFret && shape.maxFret <= maxFret;
      });

      // 依平均把位升冪排序（同把位則依弦組由高到低）
      shapes.sort(
        (a, b) =>
          a.avgFret - b.avgFret ||
          a.minFret - b.minFret ||
          a.stringSetOrder - b.stringSetOrder
      );

      shapes.forEach((shape, idx) => {
        shape.positionIndex = idx;
      });

      return shapes;
    }

    /**
     * 依行進方向建立 Close Voicings 練習序列：
     * - up / down / up-down：同三條弦橫向爬行（低→高、高→低、低→高→低）
     * - crossing：Crossing Board（選項 A：同把位區間內垂直跨 4-5-6 ↔ 3-4-5 ↔ 2-3-4 ↔ 1-2-3 弦）
     */
    function buildCrossingSequence(voicings, rangeMeta) {
      const CROSS_ORDER = ['4-5-6', '3-4-5', '2-3-4', '1-2-3'];
      const bySet = { '4-5-6': [], '3-4-5': [], '2-3-4': [], '1-2-3': [] };

      voicings.forEach((v, idx) => {
        if (bySet[v.stringSetId]) {
          bySet[v.stringSetId].push({ v, idx });
        }
      });

      const pickNearest = (list, anchorFret, maxDist = Infinity) => {
        let best = null;
        let bestDist = Infinity;
        for (const item of list) {
          const dist = Math.abs(item.v.avgFret - anchorFret);
          if (dist <= maxDist && dist < bestDist) {
            bestDist = dist;
            best = item;
          }
        }
        return best;
      };

      const isNarrowBox =
        rangeMeta &&
        Number.isFinite(rangeMeta.minFret) &&
        Number.isFinite(rangeMeta.maxFret) &&
        rangeMeta.maxFret - rangeMeta.minFret <= 7;

      const columns = [];

      if (isNarrowBox) {
        const anchorFret = (rangeMeta.minFret + rangeMeta.maxFret) / 2;
        const col = [];
        CROSS_ORDER.forEach((setId) => {
          const hit = pickNearest(bySet[setId], anchorFret);
          if (hit) col.push(hit);
        });
        if (col.length > 0) columns.push(col);
      } else {
        // 寬範圍／全指板時，逐把位區間建立垂直跨弦群組（每群組同把位由低音弦跨至高音弦）
        const anchorSetId =
          bySet['4-5-6'].length > 0
            ? '4-5-6'
            : CROSS_ORDER.find((id) => bySet[id].length > 0);

        if (anchorSetId) {
          const seenKeys = new Set();
          bySet[anchorSetId].forEach((baseItem) => {
            const anchorFret = baseItem.v.avgFret;
            const col = [];
            CROSS_ORDER.forEach((setId) => {
              const hit =
                setId === anchorSetId
                  ? baseItem
                  : pickNearest(bySet[setId], anchorFret, 3.6);
              if (hit) col.push(hit);
            });
            if (col.length > 0) {
              const key = col.map((c) => c.v.id).join('|');
              if (!seenKeys.has(key)) {
                seenKeys.add(key);
                columns.push(col);
              }
            }
          });
        }
      }

      if (columns.length === 0) return [];

      // 單一把位區間：垂直由低弦跨上高弦再折返回低弦（4-5-6 → 3-4-5 → 2-3-4 → 1-2-3 → 2-3-4 → 3-4-5）
      if (columns.length === 1) {
        const col = columns[0];
        const colIds = col.map((c) => c.v.id);
        const seq = col.map((c) => ({
          voicingIndex: c.idx,
          phase: 'cross-up',
          columnIndex: 0,
          columnCount: 1,
          columnVoicingIds: colIds
        }));
        for (let i = col.length - 2; i >= 1; i--) {
          seq.push({
            voicingIndex: col[i].idx,
            phase: 'cross-down',
            columnIndex: 0,
            columnCount: 1,
            columnVoicingIds: colIds
          });
        }
        return seq;
      }

      // 多個把位區間：依序完成每個把位的垂直跨弦（4-5-6 → 3-4-5 → 2-3-4 → 1-2-3）
      const seq = [];
      columns.forEach((col, colIdx) => {
        const colIds = col.map((c) => c.v.id);
        col.forEach((c) => {
          seq.push({
            voicingIndex: c.idx,
            phase: 'cross-up',
            columnIndex: colIdx,
            columnCount: columns.length,
            columnVoicingIds: colIds
          });
        });
      });
      return seq;
    }

    function buildTraversalSequence(voicings, direction, rangeMeta) {
      const n = voicings.length;
      if (n === 0) return [];

      if (direction === 'crossing') {
        return buildCrossingSequence(voicings, rangeMeta);
      }

      if (n === 1) return [{ voicingIndex: 0, phase: 'up' }];

      if (direction === 'up') {
        return voicings.map((_, idx) => ({ voicingIndex: idx, phase: 'up' }));
      }
      if (direction === 'down') {
        return voicings.map((_, idx) => ({ voicingIndex: n - 1 - idx, phase: 'down' }));
      }

      const seq = [];
      for (let i = 0; i < n; i++) {
        seq.push({ voicingIndex: i, phase: 'up' });
      }
      for (let i = n - 2; i >= 1; i--) {
        seq.push({ voicingIndex: i, phase: 'down' });
      }
      return seq;
    }

    function stepCircleOfFifths(currentRootPc, step) {
      const idx = CIRCLE_OF_FIFTHS.findIndex((item) => item.pc === currentRootPc);
      const safeIdx = idx === -1 ? 0 : idx;
      const nextIdx = (safeIdx + step + 12) % 12;
      return CIRCLE_OF_FIFTHS[nextIdx].pc;
    }

    return {
      ROOT_OPTIONS,
      CIRCLE_OF_FIFTHS,
      TRIAD_TYPES,
      STANDARD_STRINGS,
      STRING_SETS,
      INVERSIONS,
      buildTriad,
      findCloseVoicings,
      buildTraversalSequence,
      stepCircleOfFifths
    };
  })();

  /* ==========================================================================
   * 2. 狀態管理（StateStore）
   *    所有設定（含弦組、把位範圍、轉位篩選、五度圈與 Up & Down）封裝於單一 AppState
   * ========================================================================== */
  const STORAGE_KEY = 'guitar_triad_trainer_app_state_v1';

  function createDefaultTimers() {
    return [
      {
        id: 'timer-major-123',
        name: '大三和弦 1-2-3 弦爬把位',
        durationSec: 300,
        remainingSec: 300,
        completedCount: 0,
        preset: {
          rootPc: 0,
          triadType: 'major',
          stringSet: '1-2-3',
          inversion: 'all',
          bpm: 80,
          showCircleOfFifths: false
        }
      },
      {
        id: 'timer-dim-345',
        name: '減三和弦 3-4-5 弦轉位',
        durationSec: 300,
        remainingSec: 300,
        completedCount: 0,
        preset: {
          rootPc: 0,
          triadType: 'diminished',
          stringSet: '3-4-5',
          inversion: 'all',
          bpm: 60,
          showCircleOfFifths: false
        }
      },
      {
        id: 'timer-cof-12keys',
        name: '五度圈 12 調四度進行',
        durationSec: 600,
        remainingSec: 600,
        completedCount: 0,
        preset: {
          rootPc: 0,
          triadType: 'major',
          stringSet: 'all',
          inversion: 'all',
          bpm: 90,
          showCircleOfFifths: true
        }
      }
    ];
  }

  function sanitizeTimerPreset(rawPreset) {
    if (!rawPreset || typeof rawPreset !== 'object') return null;
    const rootNum = Number(rawPreset.rootPc);
    const rootPc = Number.isInteger(rootNum) && rootNum >= 0 && rootNum < 12 ? rootNum : 0;
    const triadType = MusicTheory.TRIAD_TYPES[rawPreset.triadType] ? rawPreset.triadType : 'major';
    const stringSet =
      rawPreset.stringSet === 'all' || Boolean(MusicTheory.STRING_SETS[rawPreset.stringSet])
        ? rawPreset.stringSet
        : 'all';
    const inversion =
      rawPreset.inversion === 'all' || Boolean(MusicTheory.INVERSIONS[rawPreset.inversion])
        ? rawPreset.inversion
        : 'all';
    const bpmNum = Number(rawPreset.bpm);
    const bpm = Number.isFinite(bpmNum) ? Math.max(40, Math.min(240, Math.round(bpmNum))) : 100;
    return {
      rootPc,
      triadType,
      stringSet,
      inversion,
      bpm,
      showCircleOfFifths: Boolean(rawPreset.showCircleOfFifths)
    };
  }

  function sanitizeTimersState(rawTimers) {
    const drawerOpen = Boolean(rawTimers?.drawerOpen);
    if (!rawTimers || !Array.isArray(rawTimers.items)) {
      return {
        drawerOpen,
        items: createDefaultTimers()
      };
    }

    const seenIds = new Set();
    const items = [];
    rawTimers.items.slice(0, 24).forEach((rawItem, idx) => {
      if (!rawItem || typeof rawItem !== 'object') return;
      let id = typeof rawItem.id === 'string' && rawItem.id.trim() ? rawItem.id.trim() : `timer-${idx + 1}`;
      if (seenIds.has(id)) id = `${id}-${idx + 1}`;
      seenIds.add(id);

      const name = String(rawItem.name || '').trim().slice(0, 40) || `練習項目 ${idx + 1}`;
      const durNum = Number(rawItem.durationSec);
      const durationSec = Number.isFinite(durNum) ? Math.max(5, Math.min(10800, Math.round(durNum))) : 300;
      const remNum = Number(rawItem.remainingSec);
      const remainingSec =
        Number.isFinite(remNum) && remNum > 0 && remNum <= durationSec
          ? Math.round(remNum)
          : durationSec;
      const compNum = Number(rawItem.completedCount);
      const completedCount = Number.isFinite(compNum) && compNum >= 0 ? Math.floor(compNum) : 0;

      items.push({
        id,
        name,
        durationSec,
        remainingSec,
        completedCount,
        preset: sanitizeTimerPreset(rawItem.preset)
      });
    });

    return { drawerOpen, items };
  }

  function sanitizeCircleState(rawCircle) {
    const direction = rawCircle?.direction === 'fifth' ? 'fifth' : 'fourth';
    const triggerMode = rawCircle?.triggerMode === 'voicing' ? 'voicing' : 'bars';
    const cyclesNum = Number(rawCircle?.cyclesPerChange);
    const cyclesPerChange = Number.isFinite(cyclesNum)
      ? Math.max(1, Math.min(32, Math.round(cyclesNum)))
      : 4;
    return {
      autoEnabled: Boolean(rawCircle?.autoEnabled),
      direction,
      triggerMode,
      cyclesPerChange
    };
  }

  function createDefaultAppState() {
    return {
      app: 'Guitar Triad Trainer',
      schemaVersion: 5,
      updatedAt: new Date().toISOString(),
      chord: {
        rootPc: 0,
        triadType: 'major'
      },
      display: {
        mode: 'note', // 'note' | 'degree'
        accidentalPref: 'auto', // 'auto' | 'sharp' | 'flat'
        showCircleOfFifths: false,
        focusMode: false,
        largeChordTones: true
      },
      fretboard: {
        maxFrets: 15 // 總格數：15 | 22
      },
      filters: {
        stringSet: 'all', // 'all' | '1-2-3' | '2-3-4' | '3-4-5' | '4-5-6'
        inversion: 'all', // 'all' | 'root' | 'first' | 'second'
        minFret: 0,
        maxFret: 15
      },
      voicing: {
        drawerOpen: false,
        traversalEnabled: false,
        direction: 'up-down', // 'up' | 'down' | 'up-down'
        viewStyle: 'all', // 'all' | 'step'
        stepIndex: 0,
        autoplayMs: 2500
      },
      metronome: {
        bpm: 100,
        timeSignature: '4/4', // '2/4' | '3/4' | '4/4' | '6/8'
        subdivision: 'quarter', // 'quarter' | 'eighth' | 'triplet' | 'sixteenth'
        syncopation: 'straight', // 'straight' | 'offbeat' | 'dotted' | 'swing' | 'shuffle'
        beatStates: ['strong', 'normal', 'normal', 'normal']
      },
      circle: {
        autoEnabled: false,
        direction: 'fourth', // 'fourth' (四度進行 -1) | 'fifth' (五度進行 +1)
        triggerMode: 'bars', // 'bars' (節拍器小節) | 'voicing' (行進循環)
        cyclesPerChange: 4
      },
      timers: {
        drawerOpen: false,
        items: createDefaultTimers()
      },
      ui: {
        activeTab: 'view-fretboard'
      },
      extensions: {
        practiceLog: []
      },
      meta: {
        lastBackupAt: null,
        lastSyncAt: null
      }
    };
  }

  const TIME_SIGNATURE_BEATS = { '2/4': 2, '3/4': 3, '4/4': 4, '6/8': 6 };
  const VALID_BEAT_STATES = ['strong', 'normal', 'sync', 'rest'];

  function createDefaultBeatStates(timeSig) {
    const count = TIME_SIGNATURE_BEATS[timeSig] || 4;
    return Array.from({ length: count }, (_, idx) => {
      if (idx === 0) return 'strong';
      if (timeSig === '6/8' && idx === 3) return 'normal';
      return 'normal';
    });
  }

  function sanitizeMetronomeState(rawMetro) {
    const timeSignature = TIME_SIGNATURE_BEATS[rawMetro?.timeSignature]
      ? rawMetro.timeSignature
      : '4/4';
    const beatCount = TIME_SIGNATURE_BEATS[timeSignature];
    const bpmNum = Number(rawMetro?.bpm);
    const bpm = Number.isFinite(bpmNum) ? Math.max(40, Math.min(240, Math.round(bpmNum))) : 100;
    const subdivision = ['quarter', 'eighth', 'triplet', 'sixteenth'].includes(rawMetro?.subdivision)
      ? rawMetro.subdivision
      : 'quarter';
    const syncopation = ['straight', 'offbeat', 'dotted', 'swing', 'shuffle'].includes(rawMetro?.syncopation)
      ? rawMetro.syncopation
      : 'straight';

    let beatStates = createDefaultBeatStates(timeSignature);
    if (Array.isArray(rawMetro?.beatStates) && rawMetro.beatStates.length === beatCount) {
      beatStates = rawMetro.beatStates.map((st, idx) =>
        VALID_BEAT_STATES.includes(st) ? st : idx === 0 ? 'strong' : 'normal'
      );
    }

    return { bpm, timeSignature, subdivision, syncopation, beatStates };
  }

  function clampFretRange(minVal, maxVal, totalFrets) {
    let minF = Number.isFinite(Number(minVal)) ? Math.round(Number(minVal)) : 0;
    let maxF = Number.isFinite(Number(maxVal)) ? Math.round(Number(maxVal)) : totalFrets;
    minF = Math.max(0, Math.min(totalFrets, minF));
    maxF = Math.max(0, Math.min(totalFrets, maxF));
    if (minF > maxF) {
      maxF = minF;
    }
    return { minFret: minF, maxFret: maxF };
  }

  function sanitizeAppState(raw) {
    const base = createDefaultAppState();
    if (!raw || typeof raw !== 'object') return base;

    const totalFrets = Number(raw.fretboard?.maxFrets) === 22 ? 22 : 15;
    const rootPc = Number(raw.chord?.rootPc);
    const triadType = raw.chord?.triadType;
    const displayMode = raw.display?.mode;
    const accidentalPref = raw.display?.accidentalPref;
    const activeTab = raw.ui?.activeTab;

    // 向下相容舊版 schemaVersion 2 的 voicing.mode / voicing.stringSet
    const legacyCloseMode = raw.voicing?.mode === 'close';
    const rawStringSet =
      raw.filters?.stringSet ?? (legacyCloseMode ? raw.voicing?.stringSet : 'all');
    const validStringSet =
      rawStringSet === 'all' || Boolean(MusicTheory.STRING_SETS[rawStringSet])
        ? rawStringSet
        : 'all';

    const rawInversion = raw.filters?.inversion;
    const validInversion =
      rawInversion === 'all' || Boolean(MusicTheory.INVERSIONS[rawInversion])
        ? rawInversion
        : 'all';

    const range = clampFretRange(
      raw.filters?.minFret ?? 0,
      raw.filters?.maxFret ?? totalFrets,
      totalFrets
    );

    const traversalEnabled =
      typeof raw.voicing?.traversalEnabled === 'boolean'
        ? raw.voicing.traversalEnabled
        : legacyCloseMode;

    const direction = raw.voicing?.direction;
    const viewStyle = raw.voicing?.viewStyle;
    const stepIndex = Number(raw.voicing?.stepIndex);
    const autoplayMs = Number(raw.voicing?.autoplayMs);

    return {
      ...base,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
      chord: {
        rootPc: Number.isInteger(rootPc) && rootPc >= 0 && rootPc < 12 ? rootPc : base.chord.rootPc,
        triadType: MusicTheory.TRIAD_TYPES[triadType] ? triadType : base.chord.triadType
      },
      display: {
        mode: displayMode === 'degree' ? 'degree' : 'note',
        accidentalPref: ['auto', 'sharp', 'flat'].includes(accidentalPref)
          ? accidentalPref
          : 'auto',
        showCircleOfFifths: Boolean(raw.display?.showCircleOfFifths),
        focusMode: Boolean(raw.display?.focusMode),
        largeChordTones:
          typeof raw.display?.largeChordTones === 'boolean'
            ? raw.display.largeChordTones
            : base.display.largeChordTones
      },
      fretboard: {
        maxFrets: totalFrets
      },
      filters: {
        stringSet: validStringSet,
        inversion: validInversion,
        minFret: range.minFret,
        maxFret: range.maxFret
      },
      voicing: {
        drawerOpen: Boolean(raw.voicing?.drawerOpen),
        traversalEnabled,
        direction: ['up', 'down', 'up-down', 'crossing'].includes(direction) ? direction : 'up-down',
        viewStyle: viewStyle === 'step' ? 'step' : 'all',
        stepIndex: Number.isInteger(stepIndex) && stepIndex >= 0 ? stepIndex : 0,
        autoplayMs: [1500, 2500, 4000].includes(autoplayMs) ? autoplayMs : 2500
      },
      metronome: sanitizeMetronomeState(raw.metronome),
      circle: sanitizeCircleState(raw.circle),
      timers: sanitizeTimersState(raw.timers),
      ui: {
        activeTab: ['view-fretboard', 'view-timers', 'view-settings'].includes(activeTab)
          ? activeTab
          : 'view-fretboard'
      },
      extensions:
        raw.extensions && typeof raw.extensions === 'object'
          ? { ...base.extensions, ...raw.extensions }
          : base.extensions,
      meta:
        raw.meta && typeof raw.meta === 'object'
          ? { ...base.meta, ...raw.meta }
          : base.meta
    };
  }

  const StateStore = (() => {
    let state = createDefaultAppState();
    const listeners = new Set();

    function load() {
      try {
        const rawText = localStorage.getItem(STORAGE_KEY);
        if (rawText) {
          state = sanitizeAppState(JSON.parse(rawText));
          // 冷啟動一律預設不自動換調，待使用者手動啟動，保留方向與循環次數設定
          state.circle.autoEnabled = false;
        } else {
          state = createDefaultAppState();
          persist();
        }
      } catch (err) {
        console.error('讀取本機 AppState 失敗，已改用預設值：', err);
        state = createDefaultAppState();
      }
      return state;
    }

    function persist() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (err) {
        console.error('寫入 localStorage 失敗：', err);
      }
    }

    function getState() {
      return state;
    }

    function update(updater, options = {}) {
      const { touchTimestamp = true, source = 'local' } = options;
      updater(state);
      if (touchTimestamp) {
        state.updatedAt = new Date().toISOString();
      }
      persist();
      listeners.forEach((fn) => fn(state, { source, shouldSync: source === 'local' && touchTimestamp }));
    }

    function replaceState(nextRawState) {
      state = sanitizeAppState(nextRawState);
      state.updatedAt = new Date().toISOString();
      persist();
      listeners.forEach((fn) => fn(state, { source: 'local', shouldSync: true }));
    }

    // 套用來自雲端的最新狀態：保留遠端 updatedAt 與當前分頁，且不重複觸發上傳
    function applyRemoteState(remoteRawState) {
      const currentTab = state.ui.activeTab;
      const sanitized = sanitizeAppState(remoteRawState);
      sanitized.ui.activeTab = currentTab;
      state = sanitized;
      persist();
      listeners.forEach((fn) => fn(state, { source: 'remote', shouldSync: false }));
    }

    function reset() {
      state = createDefaultAppState();
      persist();
      listeners.forEach((fn) => fn(state, { source: 'local', shouldSync: true }));
    }

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    return { load, getState, update, replaceState, applyRemoteState, reset, subscribe };
  })();

  /* ==========================================================================
   * 3. 瀏覽器永久儲存保護（StoragePersistence）與 GitHub Secret Gist 雲端同步（CloudSyncAdapter）
   * ========================================================================== */
  const StoragePersistence = (() => {
    let statusText = '檢查中...';

    async function requestPersistence() {
      if (!navigator.storage || typeof navigator.storage.persisted !== 'function') {
        statusText = '瀏覽器不支援自動偵測（從主畫面開啟可防清除）';
        return { supported: false, persisted: false, statusText };
      }

      try {
        let isPersisted = await navigator.storage.persisted();
        if (!isPersisted && typeof navigator.storage.persist === 'function') {
          isPersisted = await navigator.storage.persist();
        }

        let usageHint = '';
        if (typeof navigator.storage.estimate === 'function') {
          const est = await navigator.storage.estimate();
          if (est && Number.isFinite(est.usage)) {
            const kb = Math.max(1, Math.round(est.usage / 1024));
            usageHint = `（已用約 ${kb} KB）`;
          }
        }

        const isStandalone =
          window.matchMedia('(display-mode: standalone)').matches ||
          window.navigator.standalone === true;

        if (isPersisted) {
          statusText = `已啟用永久保護${usageHint}`;
        } else if (isStandalone) {
          statusText = `主畫面獨立模式（豁免 7 天清除）${usageHint}`;
        } else {
          statusText = `一般瀏覽器儲存（建議加入主畫面並啟用雲端同步）${usageHint}`;
        }

        return { supported: true, persisted: isPersisted, statusText };
      } catch (err) {
        console.warn('請求永久儲存權限時發生例外：', err);
        statusText = '一般本機儲存（建議啟用雲端同步）';
        return { supported: true, persisted: false, statusText };
      }
    }

    return {
      requestPersistence,
      getStatusText: () => statusText
    };
  })();

  const CloudSyncAdapter = (() => {
    // 同步金鑰獨立儲存，絕對不混入 AppState 或 JSON 備份檔
    const SYNC_CONFIG_KEY = 'guitar_triad_trainer_sync_config_v1';
    const GIST_FILENAME = 'guitar-triad-trainer-state.json';
    const GIST_DESCRIPTION = 'Guitar Triad Trainer - Offline-First AppState Sync';
    const API_BASE = 'https://api.github.com/gists';

    let config = {
      token: '',
      gistId: '',
      autoSync: true,
      lastSyncedAt: null,
      pendingPush: false
    };

    let runtimeState = {
      status: 'unconfigured', // 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'pending' | 'error'
      message: '未設定'
    };

    let debounceTimer = null;
    let isSyncing = false;
    const statusListeners = new Set();

    function loadConfig() {
      try {
        const raw = localStorage.getItem(SYNC_CONFIG_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          config = {
            token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
            gistId: typeof parsed.gistId === 'string' ? parsed.gistId.trim() : '',
            autoSync: parsed.autoSync !== false,
            lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
            pendingPush: Boolean(parsed.pendingPush)
          };
        }
      } catch (err) {
        console.error('讀取同步設定失敗：', err);
      }
      refreshRuntimeLabel();
      return { ...config };
    }

    function saveConfig(nextPartial) {
      config = {
        ...config,
        ...nextPartial,
        token: typeof (nextPartial.token ?? config.token) === 'string'
          ? (nextPartial.token ?? config.token).trim()
          : '',
        gistId: typeof (nextPartial.gistId ?? config.gistId) === 'string'
          ? (nextPartial.gistId ?? config.gistId).trim()
          : ''
      };
      try {
        localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(config));
      } catch (err) {
        console.error('儲存同步設定失敗：', err);
      }
      refreshRuntimeLabel();
      notifyListeners();
    }

    function clearConfig() {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = null;
      config = {
        token: '',
        gistId: '',
        autoSync: true,
        lastSyncedAt: null,
        pendingPush: false
      };
      try {
        localStorage.removeItem(SYNC_CONFIG_KEY);
      } catch (err) {
        console.error('清除同步設定失敗：', err);
      }
      setRuntimeStatus('unconfigured', '未設定');
    }

    function setRuntimeStatus(status, message) {
      runtimeState = { status, message };
      notifyListeners();
    }

    function refreshRuntimeLabel() {
      if (!config.token) {
        runtimeState = { status: 'unconfigured', message: '未設定' };
      } else if (config.pendingPush) {
        runtimeState = { status: 'pending', message: '待連線補同步' };
      } else if (config.lastSyncedAt) {
        runtimeState = { status: 'synced', message: '已連線同步' };
      } else {
        runtimeState = { status: 'idle', message: '已設定（尚未同步）' };
      }
    }

    function notifyListeners() {
      const snapshot = getStatus();
      statusListeners.forEach((fn) => fn(snapshot));
    }

    function subscribeStatus(fn) {
      statusListeners.add(fn);
      return () => statusListeners.delete(fn);
    }

    function buildHeaders(withJsonBody = false) {
      const headers = {
        Authorization: `Bearer ${config.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      };
      if (withJsonBody) {
        headers['Content-Type'] = 'application/json';
      }
      return headers;
    }

    // 自動搜尋帳號下是否已有先前建立的 Secret Gist，讓換裝置只需貼 Token 即可無痛接軌
    async function discoverExistingGistId() {
      const res = await fetch(`${API_BASE}?per_page=30`, {
        method: 'GET',
        headers: buildHeaders(false)
      });

      if (res.status === 401 || res.status === 403) {
        throw new Error('Token 驗證失敗或缺少 gist 權限');
      }
      if (!res.ok) {
        throw new Error(`無法查詢 Gist 清單（HTTP ${res.status}）`);
      }

      const list = await res.json();
      if (!Array.isArray(list)) return null;

      const matched = list.find(
        (item) => item && item.files && Object.prototype.hasOwnProperty.call(item.files, GIST_FILENAME)
      );
      if (matched && matched.id) {
        saveConfig({ gistId: matched.id });
        return matched.id;
      }
      return null;
    }

    async function pullFromCloud() {
      if (!config.token) {
        return { ok: false, remoteState: null, reason: '尚未設定 GitHub Token' };
      }
      if (!navigator.onLine) {
        return { ok: false, remoteState: null, reason: '目前為離線狀態' };
      }

      try {
        let targetGistId = config.gistId;
        if (!targetGistId) {
          targetGistId = await discoverExistingGistId();
        }
        if (!targetGistId) {
          return { ok: true, remoteState: null, notFound: true, reason: '雲端尚無同步檔，準備首次建立' };
        }

        const res = await fetch(`${API_BASE}/${encodeURIComponent(targetGistId)}`, {
          method: 'GET',
          headers: buildHeaders(false),
          cache: 'no-store'
        });

        if (res.status === 401 || res.status === 403) {
          throw new Error('Token 驗證失敗或缺少 gist 權限');
        }
        if (res.status === 404) {
          // 若舊 Gist 已被刪除，清空 gistId 以便下次重新建立
          saveConfig({ gistId: '' });
          return { ok: true, remoteState: null, notFound: true, reason: '指定的 Gist 不存在，將重新建立' };
        }
        if (!res.ok) {
          throw new Error(`拉取雲端資料失敗（HTTP ${res.status}）`);
        }

        const gistData = await res.json();
        const fileObj = gistData.files?.[GIST_FILENAME];
        if (!fileObj) {
          return { ok: true, remoteState: null, notFound: true, reason: 'Gist 內尚無狀態檔案' };
        }

        let contentText = fileObj.content;
        if (fileObj.truncated && fileObj.raw_url) {
          const rawRes = await fetch(fileObj.raw_url, { cache: 'no-store' });
          contentText = await rawRes.text();
        }

        const parsed = JSON.parse(String(contentText || '{}'));
        if (!parsed || typeof parsed !== 'object' || !parsed.chord) {
          throw new Error('雲端同步檔案格式無效');
        }

        return { ok: true, remoteState: parsed, gistId: targetGistId, reason: '已取得雲端狀態' };
      } catch (err) {
        return { ok: false, remoteState: null, reason: err.message || '雲端拉取失敗' };
      }
    }

    async function pushToCloud(appState) {
      if (!config.token) {
        return { ok: false, syncedAt: null, reason: '尚未設定 GitHub Token' };
      }
      if (!navigator.onLine) {
        saveConfig({ pendingPush: true });
        return { ok: false, syncedAt: null, reason: '目前為離線狀態，已排隊待連線補傳' };
      }

      try {
        let targetGistId = config.gistId;
        if (!targetGistId) {
          targetGistId = await discoverExistingGistId();
        }

        // 建立要上傳的乾淨快照（絕不含任何 Token）
        const syncedAt = new Date().toISOString();
        const payloadState = {
          ...appState,
          meta: {
            ...(appState.meta || {}),
            lastSyncAt: syncedAt
          }
        };

        const body = JSON.stringify({
          description: GIST_DESCRIPTION,
          public: false,
          files: {
            [GIST_FILENAME]: {
              content: JSON.stringify(payloadState, null, 2)
            }
          }
        });

        const url = targetGistId ? `${API_BASE}/${encodeURIComponent(targetGistId)}` : API_BASE;
        const method = targetGistId ? 'PATCH' : 'POST';

        const res = await fetch(url, {
          method,
          headers: buildHeaders(true),
          body
        });

        if (res.status === 401 || res.status === 403) {
          throw new Error('Token 驗證失敗或缺少 gist 權限');
        }
        if (!res.ok) {
          throw new Error(`上傳至 GitHub Gist 失敗（HTTP ${res.status}）`);
        }

        const result = await res.json();
        saveConfig({
          gistId: result.id || targetGistId || '',
          lastSyncedAt: syncedAt,
          pendingPush: false
        });

        StateStore.update(
          (s) => {
            s.meta.lastSyncAt = syncedAt;
          },
          { touchTimestamp: false, source: 'remote' }
        );

        return { ok: true, syncedAt, gistId: result.id, reason: '已上傳至私人 Secret Gist' };
      } catch (err) {
        return { ok: false, syncedAt: null, reason: err.message || '雲端上傳失敗' };
      }
    }

    /**
     * 執行雙向智慧同步（mode: 'auto' | 'force-pull' | 'force-push'）
     */
    async function syncNow(options = {}) {
      const { mode = 'auto', silent = false } = options;

      if (!config.token) {
        setRuntimeStatus('unconfigured', '未設定');
        return { ok: false, action: 'none', reason: '請先填入 GitHub Token' };
      }
      if (!navigator.onLine) {
        saveConfig({ pendingPush: mode !== 'force-pull' ? true : config.pendingPush });
        setRuntimeStatus('pending', '離線待同步');
        return { ok: false, action: 'offline', reason: '目前離線，恢復連線後將自動同步' };
      }
      if (isSyncing) {
        return { ok: false, action: 'busy', reason: '同步進行中，請稍候' };
      }

      isSyncing = true;
      setRuntimeStatus('syncing', '同步中...');

      try {
        const localState = StateStore.getState();

        if (mode === 'force-push') {
          const pushRes = await pushToCloud(localState);
          if (!pushRes.ok) throw new Error(pushRes.reason);
          setRuntimeStatus('synced', '已連線同步');
          return { ok: true, action: 'pushed', reason: '已將本機設定上傳至雲端' };
        }

        const pullRes = await pullFromCloud();
        if (!pullRes.ok) throw new Error(pullRes.reason);

        if (mode === 'force-pull') {
          if (!pullRes.remoteState) {
            setRuntimeStatus('idle', '雲端尚無資料');
            return { ok: false, action: 'empty', reason: '雲端尚無任何同步備份可還原' };
          }
          StateStore.applyRemoteState(pullRes.remoteState);
          saveConfig({ lastSyncedAt: new Date().toISOString(), pendingPush: false });
          setRuntimeStatus('synced', '已連線同步');
          return { ok: true, action: 'pulled', reason: '已從雲端還原最新設定' };
        }

        // auto 模式：依 updatedAt 時間戳自動雙向決策
        if (!pullRes.remoteState) {
          const pushRes = await pushToCloud(localState);
          if (!pushRes.ok) throw new Error(pushRes.reason);
          setRuntimeStatus('synced', '已連線同步');
          return { ok: true, action: 'created', reason: '已自動建立私人 Secret Gist 並完成首次同步' };
        }

        const localTime = Date.parse(localState.updatedAt || '') || 0;
        const remoteTime = Date.parse(pullRes.remoteState.updatedAt || '') || 0;

        if (remoteTime > localTime && !config.pendingPush) {
          StateStore.applyRemoteState(pullRes.remoteState);
          saveConfig({ lastSyncedAt: new Date().toISOString(), pendingPush: false });
          setRuntimeStatus('synced', '已連線同步');
          return { ok: true, action: 'pulled', reason: '已從雲端同步更新至最新狀態' };
        }

        if (localTime > remoteTime || config.pendingPush) {
          const pushRes = await pushToCloud(localState);
          if (!pushRes.ok) throw new Error(pushRes.reason);
          setRuntimeStatus('synced', '已連線同步');
          return { ok: true, action: 'pushed', reason: '已將最新設定背景備份至雲端' };
        }

        saveConfig({ lastSyncedAt: new Date().toISOString(), pendingPush: false });
        setRuntimeStatus('synced', '已連線同步');
        return { ok: true, action: 'up-to-date', reason: silent ? '' : '雲端與本機已是最新一致狀態' };
      } catch (err) {
        const msg = err.message || '雲端同步失敗';
        setRuntimeStatus('error', '同步異常');
        return { ok: false, action: 'error', reason: msg };
      } finally {
        isSyncing = false;
      }
    }

    // 使用者修改本機設定時呼叫：防抖 2 秒後自動背景推送
    function scheduleAutoPush() {
      if (!config.token || !config.autoSync) return;

      if (!navigator.onLine) {
        saveConfig({ pendingPush: true });
        setRuntimeStatus('pending', '離線待同步');
        return;
      }

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        syncNow({ mode: 'force-push', silent: true });
      }, 2000);
    }

    function getStatus() {
      return {
        provider: 'GitHub Secret Gist',
        configured: Boolean(config.token),
        gistId: config.gistId,
        autoSync: config.autoSync,
        lastSyncedAt: config.lastSyncedAt,
        pendingPush: config.pendingPush,
        status: runtimeState.status,
        message: runtimeState.message
      };
    }

    function getConfig() {
      return { ...config };
    }

    return {
      loadConfig,
      saveConfig,
      clearConfig,
      pushToCloud,
      pullFromCloud,
      syncNow,
      scheduleAutoPush,
      subscribeStatus,
      getStatus,
      getConfig
    };
  })();

  /* ==========================================================================
   * 3.4 螢幕防休眠管理器（WakeLockManager）
   *     節拍器播放或 Multi Timer 倒數時自動申請 Screen Wake Lock，避免 iPad 自動鎖屏
   * ========================================================================== */
  const WakeLockManager = (() => {
    let sentinel = null;
    let shouldHoldFn = () => false;

    async function acquire() {
      if (sentinel || !('wakeLock' in navigator) || document.visibilityState !== 'visible') {
        return;
      }
      try {
        const lock = await navigator.wakeLock.request('screen');
        sentinel = lock;
        lock.addEventListener('release', () => {
          if (sentinel === lock) sentinel = null;
        });
      } catch (_err) {
        // 低電量模式或瀏覽器不支援時靜默忽略
      }
    }

    async function release() {
      if (!sentinel) return;
      const prev = sentinel;
      sentinel = null;
      try {
        await prev.release();
      } catch (_err) {
        // 忽略重複釋放錯誤
      }
    }

    function syncWakeLock() {
      if (shouldHoldFn()) {
        acquire();
      } else {
        release();
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        syncWakeLock();
      }
    });

    return {
      setCondition: (fn) => {
        shouldHoldFn = typeof fn === 'function' ? fn : () => false;
      },
      syncWakeLock,
      isActive: () => Boolean(sentinel)
    };
  })();

  /* ==========================================================================
   * 3.5 高精度離線節拍器引擎（MetronomeEngine）
   *     採用 Web Audio API Lookahead 排程，支援 BPM、拍號、音符細分、切分與互動拍點
   *     並針對 iPadOS / Safari 鎖屏喚醒後 AudioContext interrupted 與時鐘飄移完整防護
   * ========================================================================== */
  const MetronomeEngine = (() => {
    let audioCtx = null;
    let isPlaying = false;
    let schedulerTimer = null;
    let recoveryCheckTimer = null;
    let nextBeatTime = 0;
    let currentBeatIndex = 0;
    const visualTimers = new Set();
    let onVisualBeatCb = null;
    let onPlayStateChangeCb = null;
    let onInterruptCb = null;
    let tapTimestamps = [];

    // iPadOS 鎖屏恢復狀態
    let ctxNeedsRebuild = false; // 曾進入背景／偵測到時鐘凍結，下次手勢強制重建全新 AudioContext
    let awaitingGestureResume = false; // 等待使用者點螢幕任一處後自動續播
    let gestureListenerInstalled = false;
    let stallGraceUntil = 0; // 啟動／恢復後的時鐘偵測寬限期
    let clockProbeCtx = 0;
    let clockProbePerf = 0;

    const LOOKAHEAD_MS = 25;
    const SCHEDULE_AHEAD_SEC = 0.12;
    const STALL_GRACE_MS = 1500;
    const STALL_LIMIT_MS = 700;
    // 這些按鈕自己會處理啟動，點它們時不觸發「點任一處續播」，避免啟動後又被按鈕立刻關掉
    const GESTURE_RESUME_EXCLUDE = '#btn-metro-play, #btn-circle-auto-toggle';

    function clearVisualTimers() {
      visualTimers.forEach((id) => clearTimeout(id));
      visualTimers.clear();
    }

    // 播放 1 sample 靜音緩衝，可靠喚醒 iOS / iPadOS WebKit 音訊硬體通道
    function playSilentUnlockBuffer(ctx) {
      if (!ctx || ctx.state === 'closed') return;
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch (_err) {
        // 靜默忽略
      }
    }

    function bindAudioStateListener(ctx) {
      ctx.onstatechange = () => {
        if (ctx !== audioCtx) return;
        if (ctx.state === 'interrupted' || ctx.state === 'suspended') {
          ctxNeedsRebuild = true;
        } else if (isPlaying && ctx.state === 'running') {
          if (nextBeatTime < ctx.currentTime - 0.5 || nextBeatTime > ctx.currentTime + 2) {
            nextBeatTime = ctx.currentTime + 0.05;
          }
        }
      };
    }

    function resetClockProbe() {
      clockProbeCtx = audioCtx ? audioCtx.currentTime : 0;
      clockProbePerf = performance.now();
    }

    function createFreshAudioContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      // Safari 16.4+ Audio Session API：宣告為播放類音訊，降低被系統中斷機率（不支援時自動略過）
      try {
        if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
          navigator.audioSession.type = 'playback';
        }
      } catch (_err) {
        // 忽略
      }

      const oldCtx = audioCtx;
      let freshCtx = null;
      try {
        freshCtx = new AudioCtx();
      } catch (err) {
        console.warn('建立 AudioContext 失敗，沿用舊體：', err);
        return audioCtx;
      }

      // 先建立新體再非同步關閉舊體，避免建立失敗時完全沒有可用音訊
      if (oldCtx && oldCtx.state !== 'closed') {
        try {
          oldCtx.onstatechange = null;
          oldCtx.close().catch(() => {});
        } catch (_err) {
          // 忽略關閉例外
        }
      }

      audioCtx = freshCtx;
      bindAudioStateListener(audioCtx);
      ctxNeedsRebuild = false;
      resetClockProbe();
      // 播放中重建（例如計時器觸發解鎖）時，轉換到新音訊時間軸，避免下一拍落在遠方永遠等不到
      if (isPlaying) {
        clearVisualTimers();
        nextBeatTime = audioCtx.currentTime + 0.06;
        stallGraceUntil = performance.now() + STALL_GRACE_MS;
      }
      return audioCtx;
    }

    function ensureAudioContext(fromUserGesture = false) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      // iPadOS 鎖屏喚醒後 AudioContext 可能卡在 'interrupted'／'suspended'，
      // 甚至回報 'running' 但音訊時鐘已凍結（殭屍狀態）。
      // 只要是使用者手勢且不確定健康，就直接重建全新 AudioContext，最可靠
      const needsRebuild =
        !audioCtx ||
        audioCtx.state === 'closed' ||
        (fromUserGesture && (ctxNeedsRebuild || audioCtx.state !== 'running'));

      if (needsRebuild) {
        createFreshAudioContext();
      }
      if (!audioCtx) return null;

      if (audioCtx.state !== 'running') {
        audioCtx.resume().catch(() => {});
      }

      if (fromUserGesture) {
        playSilentUnlockBuffer(audioCtx);
      }
      return audioCtx;
    }

    // 是否為「殭屍」音訊時鐘：currentTime 超過門檻時間未前進
    function isClockStalled() {
      if (!audioCtx) return true;
      const nowPerf = performance.now();
      const ctxT = audioCtx.currentTime;
      if (ctxT > clockProbeCtx + 0.002) {
        clockProbeCtx = ctxT;
        clockProbePerf = nowPerf;
        return false;
      }
      return nowPerf - clockProbePerf > STALL_LIMIT_MS;
    }

    function removeGestureResumeListener() {
      if (!gestureListenerInstalled) return;
      gestureListenerInstalled = false;
      document.removeEventListener('touchend', handleGestureResume, true);
      document.removeEventListener('click', handleGestureResume, true);
      document.removeEventListener('keydown', handleGestureResume, true);
    }

    // 使用者點螢幕任一處（pointerup / touchend 屬 iOS 合法音訊解鎖手勢）時，重建音訊並自動續播
    function handleGestureResume(e) {
      if (!awaitingGestureResume) {
        removeGestureResumeListener();
        return;
      }
      const target = e && e.target;
      const hitExcluded =
        target && typeof target.closest === 'function' && target.closest(GESTURE_RESUME_EXCLUDE);
      removeGestureResumeListener();
      awaitingGestureResume = false;
      if (hitExcluded) {
        // 交給該按鈕自己的 click 處理啟動（此時 ctxNeedsRebuild 仍為 true，會重建全新音訊）
        return;
      }
      start();
    }

    function installGestureResumeListener() {
      if (gestureListenerInstalled) return;
      gestureListenerInstalled = true;
      document.addEventListener('touchend', handleGestureResume, true);
      document.addEventListener('click', handleGestureResume, true);
      document.addEventListener('keydown', handleGestureResume, true);
    }

    // 系統不允許自動恢復音訊時：乾淨停止排程、按鈕復位，並等待下一次點擊任一處自動續播
    function enterAwaitGestureResume(message) {
      const wasPlaying = isPlaying;
      if (schedulerTimer) {
        clearInterval(schedulerTimer);
        schedulerTimer = null;
      }
      if (recoveryCheckTimer) {
        clearTimeout(recoveryCheckTimer);
        recoveryCheckTimer = null;
      }
      clearVisualTimers();
      isPlaying = false;
      ctxNeedsRebuild = true;

      if (wasPlaying) {
        awaitingGestureResume = true;
        installGestureResumeListener();
      }

      WakeLockManager.syncWakeLock();
      if (typeof onVisualBeatCb === 'function') onVisualBeatCb(-1);
      if (typeof onPlayStateChangeCb === 'function') onPlayStateChangeCb(false);
      if (wasPlaying && message && typeof onInterruptCb === 'function') {
        onInterruptCb(message);
      }
    }

    function unlockFromGesture() {
      ensureAudioContext(true);
    }

    // 合成清脆木魚／機械節拍音色（純 Web Audio，完全離線）
    function playTone(time, kind) {
      if (!audioCtx || audioCtx.state === 'closed') return;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      let freq = 960;
      let peakGain = 0.42;
      let duration = 0.036;
      let wave = 'triangle';

      if (kind === 'strong') {
        freq = 1520;
        peakGain = 0.65;
        duration = 0.045;
        wave = 'triangle';
      } else if (kind === 'normal') {
        freq = 980;
        peakGain = 0.42;
        duration = 0.035;
        wave = 'triangle';
      } else if (kind === 'sync') {
        // 切分強調音：清亮高辨識度
        freq = 1280;
        peakGain = 0.56;
        duration = 0.04;
        wave = 'sine';
      } else if (kind === 'soft') {
        freq = 760;
        peakGain = 0.18;
        duration = 0.024;
        wave = 'sine';
      } else {
        // subdivision 弱細分音
        freq = 660;
        peakGain = 0.22;
        duration = 0.022;
        wave = 'sine';
      }

      osc.type = wave;
      osc.frequency.setValueAtTime(freq, time);
      // 極短的音高下墜包絡，模擬木頭敲擊瞬態
      osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.68), time + duration);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peakGain, time + 0.0025);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(time);
      osc.stop(time + duration + 0.01);
    }

    // Multi Timer 到點溫和提示音（C5 → E5 → G5 柔和分解和弦鐘聲）
    function playTimerDoneChime() {
      const ctx = ensureAudioContext(false);
      if (!ctx || ctx.state !== 'running') return;
      const baseTime = ctx.currentTime + 0.02;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const t = baseTime + idx * 0.13;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.28, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    }

    // 計算單一拍內的所有音符與切分時間偏移（相對於該拍起始點 0..1 比例）
    function buildBeatEvents(beatState, subdivision, syncopation) {
      if (beatState === 'rest') return [];

      const events = [];
      const baseKind = beatState === 'strong' ? 'strong' : 'normal';

      if (syncopation === 'offbeat') {
        // 反拍切分：正拍輕底拍（強拍稍清亮），後半拍 50% 發出鮮明切分強調音
        events.push({ frac: 0, kind: beatState === 'strong' ? 'normal' : 'soft' });
        events.push({ frac: 0.5, kind: 'sync' });
        if (subdivision === 'sixteenth') {
          events.push({ frac: 0.25, kind: 'sub' });
          events.push({ frac: 0.75, kind: 'sub' });
        } else if (subdivision === 'triplet') {
          events.push({ frac: 1 / 3, kind: 'sub' });
          events.push({ frac: 2 / 3, kind: 'sub' });
        }
        return events;
      }

      if (syncopation === 'dotted') {
        // 附點切分：0% 正拍 + 75%（附點八分後之十六分切分點）清脆強調
        events.push({ frac: 0, kind: baseKind });
        events.push({ frac: 0.75, kind: 'sync' });
        if (subdivision === 'sixteenth') {
          events.push({ frac: 0.25, kind: 'sub' });
          events.push({ frac: 0.5, kind: 'sub' });
        } else if (subdivision === 'eighth') {
          events.push({ frac: 0.5, kind: 'soft' });
        }
        return events;
      }

      if (syncopation === 'swing') {
        // Swing 搖擺：2:1 三連音搖擺（0% + 66.67% 延後反拍）
        events.push({ frac: 0, kind: baseKind });
        events.push({ frac: 2 / 3, kind: beatState === 'sync' ? 'sync' : 'normal' });
        if (subdivision === 'triplet') {
          events.push({ frac: 1 / 3, kind: 'soft' });
        }
        return events;
      }

      if (syncopation === 'shuffle') {
        // Shuffle（藍調／搖滾跳動律動）：0% 沉穩正拍＋66.67% 鮮明切分強調反拍，帶出強烈推進感
        events.push({ frac: 0, kind: baseKind });
        if (subdivision === 'triplet') {
          // 搭配三連音細分：1/3 補輕柔鬼音（Ghost note）
          events.push({ frac: 1 / 3, kind: 'soft' });
          events.push({ frac: 2 / 3, kind: 'sync' });
        } else if (subdivision === 'sixteenth') {
          // 搭配十六分細分：加入細碎切分推進
          events.push({ frac: 1 / 3, kind: 'sub' });
          events.push({ frac: 2 / 3, kind: 'sync' });
          events.push({ frac: 5 / 6, kind: 'soft' });
        } else {
          events.push({ frac: 2 / 3, kind: 'sync' });
        }
        return events;
      }

      // straight（直拍）：若個別拍點被設為「切分 (sync)」，則該拍正拍柔和＋後半拍 50% 強調
      if (beatState === 'sync') {
        events.push({ frac: 0, kind: 'soft' });
        events.push({ frac: 0.5, kind: 'sync' });
      } else {
        events.push({ frac: 0, kind: baseKind });
      }

      if (subdivision === 'eighth') {
        if (beatState !== 'sync') events.push({ frac: 0.5, kind: 'sub' });
      } else if (subdivision === 'triplet') {
        events.push({ frac: 1 / 3, kind: 'sub' });
        events.push({ frac: 2 / 3, kind: 'sub' });
      } else if (subdivision === 'sixteenth') {
        events.push({ frac: 0.25, kind: 'sub' });
        if (beatState !== 'sync') events.push({ frac: 0.5, kind: 'sub' });
        events.push({ frac: 0.75, kind: 'sub' });
      }

      return events;
    }

    function scheduleBeat(beatIdx, beatTime, metroState) {
      const beatDuration = 60 / metroState.bpm;
      const beatState = metroState.beatStates[beatIdx] || 'normal';
      const events = buildBeatEvents(beatState, metroState.subdivision, metroState.syncopation);

      events.forEach((ev) => {
        playTone(beatTime + ev.frac * beatDuration, ev.kind);
      });

      // 精準排程視覺拍點閃爍（對齊音訊時鐘）
      const delayMs = Math.max(0, (beatTime - audioCtx.currentTime) * 1000);
      const timerId = setTimeout(() => {
        visualTimers.delete(timerId);
        if (isPlaying && typeof onVisualBeatCb === 'function') {
          onVisualBeatCb(beatIdx);
        }
      }, delayMs);
      visualTimers.add(timerId);
    }

    function scheduler() {
      if (!isPlaying || !audioCtx) return;
      // 背景／鎖屏期間不排程，等回到前景再由 handleForegroundReturn 檢查健康度
      if (document.visibilityState === 'hidden') return;

      const inGrace = performance.now() < stallGraceUntil;

      // 音訊被系統暫停或中斷：寬限期內等待 resume，逾時則改為「點任一處續播」，絕不假播放卡死
      if (audioCtx.state !== 'running') {
        if (!inGrace) {
          enterAwaitGestureResume('節拍器音訊被系統暫停，點螢幕任一處即可繼續');
        }
        return;
      }

      // 殭屍時鐘看門狗：狀態顯示 running 但 currentTime 凍結 → 立即停止並等待手勢重建
      if (isClockStalled()) {
        if (!inGrace) {
          enterAwaitGestureResume('節拍器音訊時鐘已凍結，點螢幕任一處即可繼續');
        }
        return;
      }

      const now = audioCtx.currentTime;
      // 時間軸錯位保護：下一拍不可能超過 2 秒後（40 BPM 一拍也只有 1.5 秒），若發生則立即對齊
      if (nextBeatTime > now + 2) {
        nextBeatTime = now + 0.05;
      }
      // 鎖屏／切回前景後的時鐘飄移保護：若落後超過 0.5 秒直接對齊當前時間
      if (nextBeatTime < now - 0.5) {
        nextBeatTime = now + 0.05;
      }

      const metroState = StateStore.getState().metronome;
      const totalBeats = TIME_SIGNATURE_BEATS[metroState.timeSignature] || 4;
      const beatDuration = 60 / metroState.bpm;

      let guardCount = 0;
      while (nextBeatTime < now + SCHEDULE_AHEAD_SEC && guardCount < 8) {
        const safeBeat = currentBeatIndex % totalBeats;
        scheduleBeat(safeBeat, nextBeatTime, metroState);
        nextBeatTime += beatDuration;
        currentBeatIndex = (safeBeat + 1) % totalBeats;
        guardCount += 1;
      }
    }

    function handleForegroundReturn() {
      if (!isPlaying || !audioCtx) return;
      clearVisualTimers();

      if (recoveryCheckTimer) {
        clearTimeout(recoveryCheckTimer);
        recoveryCheckTimer = null;
      }

      // 先嘗試非手勢恢復（部分情況 iPadOS 允許），再用「時鐘是否真的有前進」驗證，而不是只看 state
      if (audioCtx.state !== 'running') {
        audioCtx.resume().catch(() => {});
      }

      const probeCtx = audioCtx;
      const t0 = probeCtx.currentTime;
      const p0 = performance.now();

      recoveryCheckTimer = setTimeout(() => {
        recoveryCheckTimer = null;
        if (!isPlaying || audioCtx !== probeCtx) return;

        const ctxAdvanced = probeCtx.currentTime - t0;
        const realElapsed = (performance.now() - p0) / 1000;
        const healthy =
          probeCtx.state === 'running' && realElapsed > 0 && ctxAdvanced > realElapsed * 0.5;

        if (healthy) {
          // 快速恢復成功：對齊音訊時鐘後繼續排程
          ctxNeedsRebuild = false;
          resetClockProbe();
          stallGraceUntil = performance.now() + STALL_GRACE_MS;
          nextBeatTime = probeCtx.currentTime + 0.05;
          scheduler();
        } else {
          // 系統不允許自動恢復（interrupted／suspended／殭屍時鐘）→ 等待點任一處自動重建續播
          enterAwaitGestureResume('螢幕已喚醒：點螢幕任一處即可繼續節拍');
        }
      }, 450);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        clearVisualTimers();
        // 一旦進入背景／鎖屏，下一次手動啟動一律重建全新 AudioContext（除非快速恢復驗證為健康）
        ctxNeedsRebuild = true;
        if (typeof onVisualBeatCb === 'function') onVisualBeatCb(-1);
      } else if (document.visibilityState === 'visible') {
        handleForegroundReturn();
      }
    });

    window.addEventListener('pageshow', (e) => {
      if (e && e.persisted) ctxNeedsRebuild = true;
      handleForegroundReturn();
    });

    // iPadOS 主畫面獨立 PWA 有時喚醒僅觸發 focus 未觸發 visibilitychange，一併納入恢復檢查
    window.addEventListener('focus', () => {
      if (isPlaying && !recoveryCheckTimer) {
        handleForegroundReturn();
      }
    });

    function start() {
      awaitingGestureResume = false;
      removeGestureResumeListener();

      const ctx = ensureAudioContext(true);
      if (!ctx) {
        return { ok: false, reason: '此瀏覽器不支援 Web Audio 節拍器' };
      }
      if (isPlaying) return { ok: true };

      if (schedulerTimer) {
        clearInterval(schedulerTimer);
        schedulerTimer = null;
      }

      isPlaying = true;
      currentBeatIndex = 0;
      resetClockProbe();
      stallGraceUntil = performance.now() + STALL_GRACE_MS;
      nextBeatTime = ctx.currentTime + 0.04;
      scheduler();
      schedulerTimer = setInterval(scheduler, LOOKAHEAD_MS);

      // 啟動後確認 iOS 音訊已進入 running（避免第一次點擊時仍在非同步 resume 中漏排第一拍）
      setTimeout(() => {
        if (!isPlaying || !audioCtx) return;
        if (audioCtx.state !== 'running') {
          audioCtx.resume().catch(() => {});
        } else if (nextBeatTime < audioCtx.currentTime - 0.3) {
          nextBeatTime = audioCtx.currentTime + 0.04;
        }
      }, 180);

      WakeLockManager.syncWakeLock();
      if (typeof onPlayStateChangeCb === 'function') onPlayStateChangeCb(true);
      return { ok: true };
    }

    function stop() {
      if (recoveryCheckTimer) {
        clearTimeout(recoveryCheckTimer);
        recoveryCheckTimer = null;
      }
      awaitingGestureResume = false;
      removeGestureResumeListener();
      if (!isPlaying) return;
      isPlaying = false;
      if (schedulerTimer) {
        clearInterval(schedulerTimer);
        schedulerTimer = null;
      }
      clearVisualTimers();
      WakeLockManager.syncWakeLock();
      if (typeof onVisualBeatCb === 'function') onVisualBeatCb(-1);
      if (typeof onPlayStateChangeCb === 'function') onPlayStateChangeCb(false);
    }

    function toggle() {
      if (isPlaying) {
        stop();
        return false;
      }
      start();
      return isPlaying;
    }

    function tapTempo() {
      ensureAudioContext(true);
      const now = performance.now();
      if (tapTimestamps.length > 0 && now - tapTimestamps[tapTimestamps.length - 1] > 2400) {
        tapTimestamps = [];
      }
      tapTimestamps.push(now);
      if (tapTimestamps.length > 6) {
        tapTimestamps.shift();
      }
      if (tapTimestamps.length < 2) return null;

      let totalInterval = 0;
      for (let i = 1; i < tapTimestamps.length; i++) {
        totalInterval += tapTimestamps[i] - tapTimestamps[i - 1];
      }
      const avgMs = totalInterval / (tapTimestamps.length - 1);
      if (avgMs <= 0) return null;
      return Math.max(40, Math.min(240, Math.round(60000 / avgMs)));
    }

    return {
      start,
      stop,
      toggle,
      tapTempo,
      unlockFromGesture,
      playTimerDoneChime,
      isPlaying: () => isPlaying,
      isAwaitingGestureResume: () => awaitingGestureResume,
      onVisualBeat: (fn) => {
        onVisualBeatCb = fn;
      },
      onPlayStateChange: (fn) => {
        onPlayStateChangeCb = fn;
      },
      onInterrupt: (fn) => {
        onInterruptCb = fn;
      }
    };
  })();

  /* ==========================================================================
   * 3.6 多組練習計時器引擎（MultiTimerEngine）
   *     以 Date.now() 絕對到期時間戳計算倒數（鎖屏不漂移），支援多組並行與循序連播
   * ========================================================================== */
  const MultiTimerEngine = (() => {
    const runningEnds = new Map(); // timerId -> endTimestampMs
    let sequentialActiveId = null;
    let tickInterval = null;
    const tickListeners = new Set();
    const eventListeners = new Set();

    function emitTick() {
      tickListeners.forEach((fn) => fn());
    }

    function emitEvent(evt) {
      eventListeners.forEach((fn) => fn(evt));
    }

    function ensureTickLoop() {
      if (runningEnds.size > 0 && !tickInterval) {
        tickInterval = setInterval(handleTick, 250);
      } else if (runningEnds.size === 0 && tickInterval) {
        clearInterval(tickInterval);
        tickInterval = null;
      }
      WakeLockManager.syncWakeLock();
    }

    function findItem(id) {
      return StateStore.getState().timers.items.find((item) => item.id === id) || null;
    }

    function getRemainingSec(itemOrId) {
      const item = typeof itemOrId === 'string' ? findItem(itemOrId) : itemOrId;
      if (!item) return 0;
      if (runningEnds.has(item.id)) {
        const diffMs = runningEnds.get(item.id) - Date.now();
        return Math.max(0, Math.ceil(diffMs / 1000));
      }
      return item.remainingSec;
    }

    function isRunning(id) {
      return runningEnds.has(id);
    }

    function hasRunning() {
      return runningEnds.size > 0;
    }

    function isSequential() {
      return sequentialActiveId !== null && runningEnds.has(sequentialActiveId);
    }

    function getPrimaryRunningItem() {
      const items = StateStore.getState().timers.items;
      if (sequentialActiveId && runningEnds.has(sequentialActiveId)) {
        const seqItem = items.find((t) => t.id === sequentialActiveId);
        if (seqItem) return seqItem;
      }
      for (const item of items) {
        if (runningEnds.has(item.id)) return item;
      }
      return null;
    }

    function startTimer(id, options = {}) {
      const { asSequential = false } = options;
      const item = findItem(id);
      if (!item) return false;

      MetronomeEngine.unlockFromGesture();

      if (!asSequential) {
        sequentialActiveId = null;
      }

      const startSec = item.remainingSec > 0 ? item.remainingSec : item.durationSec;
      runningEnds.set(id, Date.now() + startSec * 1000);
      ensureTickLoop();
      emitTick();
      return true;
    }

    function pauseTimer(id, options = {}) {
      const { silent = false } = options;
      if (!runningEnds.has(id)) return false;

      const rem = getRemainingSec(id);
      runningEnds.delete(id);
      if (sequentialActiveId === id) {
        sequentialActiveId = null;
      }

      StateStore.update(
        (s) => {
          const target = s.timers.items.find((t) => t.id === id);
          if (target) {
            target.remainingSec = rem > 0 ? rem : target.durationSec;
          }
        },
        { touchTimestamp: false }
      );

      ensureTickLoop();
      if (!silent) emitTick();
      return true;
    }

    function toggleTimer(id) {
      if (runningEnds.has(id)) {
        pauseTimer(id);
        return false;
      }
      startTimer(id);
      return true;
    }

    function resetTimer(id) {
      runningEnds.delete(id);
      if (sequentialActiveId === id) {
        sequentialActiveId = null;
      }
      StateStore.update(
        (s) => {
          const target = s.timers.items.find((t) => t.id === id);
          if (target) {
            target.remainingSec = target.durationSec;
          }
        },
        { touchTimestamp: false }
      );
      ensureTickLoop();
      emitTick();
    }

    function resetAll() {
      runningEnds.clear();
      sequentialActiveId = null;
      StateStore.update(
        (s) => {
          s.timers.items.forEach((t) => {
            t.remainingSec = t.durationSec;
          });
        },
        { touchTimestamp: false }
      );
      ensureTickLoop();
      emitTick();
    }

    function stopAllSilent() {
      runningEnds.clear();
      sequentialActiveId = null;
      ensureTickLoop();
    }

    function handleTimerDeleted(id) {
      runningEnds.delete(id);
      if (sequentialActiveId === id) {
        sequentialActiveId = null;
      }
      ensureTickLoop();
      emitTick();
    }

    function toggleSequence() {
      if (isSequential()) {
        pauseTimer(sequentialActiveId);
        return false;
      }

      const items = StateStore.getState().timers.items;
      if (items.length === 0) {
        emitEvent({ type: 'empty' });
        return false;
      }

      MetronomeEngine.unlockFromGesture();

      // 先暫停其他獨立執行中的計時器，確保循序課表單線程進行
      Array.from(runningEnds.keys()).forEach((runningId) => {
        pauseTimer(runningId, { silent: true });
      });

      const resumeCandidate = items.find(
        (t) => t.remainingSec > 0 && t.remainingSec < t.durationSec
      );
      const firstTarget = resumeCandidate || items[0];

      sequentialActiveId = firstTarget.id;
      emitEvent({ type: 'sequence-start', item: firstTarget });
      startTimer(firstTarget.id, { asSequential: true });
      return true;
    }

    function handleTick() {
      if (runningEnds.size === 0) {
        ensureTickLoop();
        return;
      }

      const now = Date.now();
      const finishedIds = [];

      runningEnds.forEach((endMs, id) => {
        if (now >= endMs) {
          finishedIds.push(id);
        }
      });

      if (finishedIds.length > 0) {
        const itemsSnapshot = StateStore.getState().timers.items;

        finishedIds.forEach((id) => {
          runningEnds.delete(id);
          const itemIdx = itemsSnapshot.findIndex((t) => t.id === id);
          const finishedItem = itemIdx >= 0 ? { ...itemsSnapshot[itemIdx] } : null;

          StateStore.update((s) => {
            const target = s.timers.items.find((t) => t.id === id);
            if (target) {
              target.completedCount = (target.completedCount || 0) + 1;
              target.remainingSec = target.durationSec;
            }
          });

          MetronomeEngine.playTimerDoneChime();
          if (finishedItem) {
            emitEvent({ type: 'completed', item: finishedItem });
          }

          if (sequentialActiveId === id) {
            const latestItems = StateStore.getState().timers.items;
            const nextItem = itemIdx >= 0 ? latestItems[itemIdx + 1] : null;
            if (nextItem) {
              sequentialActiveId = nextItem.id;
              emitEvent({ type: 'sequence-next', item: nextItem });
              startTimer(nextItem.id, { asSequential: true });
            } else {
              sequentialActiveId = null;
              emitEvent({ type: 'sequence-finished' });
            }
          }
        });

        ensureTickLoop();
      }

      emitTick();
    }

    // 螢幕喚醒或切回分頁時立即同步實際經過時間
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && runningEnds.size > 0) {
        handleTick();
      }
    });

    return {
      startTimer,
      pauseTimer,
      toggleTimer,
      resetTimer,
      resetAll,
      stopAllSilent,
      handleTimerDeleted,
      toggleSequence,
      getRemainingSec,
      isRunning,
      hasRunning,
      isSequential,
      getPrimaryRunningItem,
      subscribeTick: (fn) => {
        tickListeners.add(fn);
        return () => tickListeners.delete(fn);
      },
      subscribeEvent: (fn) => {
        eventListeners.add(fn);
        return () => eventListeners.delete(fn);
      }
    };
  })();

  WakeLockManager.setCondition(() => MetronomeEngine.isPlaying() || MultiTimerEngine.hasRunning());

  /* ==========================================================================
   * 4. 輸入控制模組（inputModule）
   * ========================================================================== */
  const inputModule = (() => {
    const customInputs = new Map();

    function dispatchAction(actionType, payload) {
      switch (actionType) {
        case 'SET_ROOT':
          StateStore.update((s) => {
            s.chord.rootPc = ((Number(payload) || 0) % 12 + 12) % 12;
            s.voicing.stepIndex = 0;
          });
          break;
        case 'STEP_ROOT_SEMITONE':
          StateStore.update((s) => {
            s.chord.rootPc = ((s.chord.rootPc + (Number(payload) || 1)) % 12 + 12) % 12;
            s.voicing.stepIndex = 0;
          });
          break;
        case 'STEP_CIRCLE_OF_FIFTHS':
          StateStore.update((s) => {
            s.chord.rootPc = MusicTheory.stepCircleOfFifths(s.chord.rootPc, Number(payload) || 1);
            s.voicing.stepIndex = 0;
          });
          break;
        case 'SET_TRIAD_TYPE':
          StateStore.update((s) => {
            s.chord.triadType = String(payload);
            s.voicing.stepIndex = 0;
          });
          break;
        case 'SET_DISPLAY_MODE':
          StateStore.update((s) => {
            s.display.mode = payload === 'degree' ? 'degree' : 'note';
          });
          break;
        case 'SET_ACCIDENTAL_PREF':
          StateStore.update((s) => {
            s.display.accidentalPref = String(payload);
          });
          break;
        case 'TOGGLE_CIRCLE_OF_FIFTHS':
          StateStore.update((s) => {
            s.display.showCircleOfFifths =
              typeof payload === 'boolean' ? payload : !s.display.showCircleOfFifths;
          });
          break;
        case 'TOGGLE_FOCUS_MODE':
          StateStore.update((s) => {
            s.display.focusMode =
              typeof payload === 'boolean' ? payload : !s.display.focusMode;
          });
          break;
        case 'TOGGLE_LARGE_CHORD_TONES':
          StateStore.update((s) => {
            s.display.largeChordTones =
              typeof payload === 'boolean' ? payload : !s.display.largeChordTones;
          });
          break;
        case 'SET_MAX_FRETS':
          StateStore.update((s) => {
            const prevTotal = s.fretboard.maxFrets;
            const nextTotal = Number(payload) === 22 ? 22 : 15;
            const wasFullRange = s.filters.minFret === 0 && s.filters.maxFret === prevTotal;
            s.fretboard.maxFrets = nextTotal;
            if (wasFullRange) {
              s.filters.minFret = 0;
              s.filters.maxFret = nextTotal;
            } else {
              const clamped = clampFretRange(s.filters.minFret, s.filters.maxFret, nextTotal);
              s.filters.minFret = clamped.minFret;
              s.filters.maxFret = clamped.maxFret;
            }
            s.voicing.stepIndex = 0;
          });
          break;
        case 'SET_STRING_SET':
          StateStore.update((s) => {
            if (payload === 'all' || MusicTheory.STRING_SETS[payload]) {
              s.filters.stringSet = payload;
              s.voicing.stepIndex = 0;
            }
          });
          break;
        case 'SET_INVERSION':
          StateStore.update((s) => {
            if (payload === 'all' || MusicTheory.INVERSIONS[payload]) {
              s.filters.inversion = payload;
              s.voicing.stepIndex = 0;
            }
          });
          break;
        case 'SET_FRET_RANGE':
          StateStore.update((s) => {
            const total = s.fretboard.maxFrets;
            const { minFret, maxFret } = clampFretRange(payload.minFret, payload.maxFret, total);
            s.filters.minFret = minFret;
            s.filters.maxFret = maxFret;
            s.voicing.stepIndex = 0;
          });
          break;
        case 'NUDGE_MIN_FRET':
          StateStore.update((s) => {
            const total = s.fretboard.maxFrets;
            const nextMin = Math.max(0, Math.min(total, s.filters.minFret + Number(payload)));
            const nextMax = Math.max(nextMin, s.filters.maxFret);
            s.filters.minFret = nextMin;
            s.filters.maxFret = nextMax;
            s.voicing.stepIndex = 0;
          });
          break;
        case 'NUDGE_MAX_FRET':
          StateStore.update((s) => {
            const total = s.fretboard.maxFrets;
            const nextMax = Math.max(0, Math.min(total, s.filters.maxFret + Number(payload)));
            const nextMin = Math.min(s.filters.minFret, nextMax);
            s.filters.minFret = nextMin;
            s.filters.maxFret = nextMax;
            s.voicing.stepIndex = 0;
          });
          break;
        case 'TOGGLE_VOICING_DRAWER':
          StateStore.update((s) => {
            const nextOpen = typeof payload === 'boolean' ? payload : !s.voicing.drawerOpen;
            s.voicing.drawerOpen = nextOpen;
            if (nextOpen) s.timers.drawerOpen = false;
          });
          break;
        case 'TOGGLE_TIMER_DRAWER':
          StateStore.update((s) => {
            const nextOpen = typeof payload === 'boolean' ? payload : !s.timers.drawerOpen;
            s.timers.drawerOpen = nextOpen;
            if (nextOpen) s.voicing.drawerOpen = false;
          });
          break;
        case 'ADD_TIMER':
          StateStore.update((s) => {
            if (!payload || typeof payload !== 'object') return;
            const name = String(payload.name || '').trim().slice(0, 40) || '自訂練習';
            const durationSec = Math.max(5, Math.min(10800, Math.round(Number(payload.durationSec) || 300)));
            const newItem = {
              id: `timer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name,
              durationSec,
              remainingSec: durationSec,
              completedCount: 0,
              preset: sanitizeTimerPreset(payload.preset)
            };
            s.timers.items.push(newItem);
          });
          break;
        case 'UPDATE_TIMER':
          StateStore.update((s) => {
            if (!payload || !payload.id) return;
            const target = s.timers.items.find((t) => t.id === payload.id);
            if (!target) return;
            const nextName = String(payload.name || '').trim().slice(0, 40) || target.name;
            const nextDur = Math.max(5, Math.min(10800, Math.round(Number(payload.durationSec) || target.durationSec)));
            const durChanged = nextDur !== target.durationSec;
            target.name = nextName;
            target.durationSec = nextDur;
            if (durChanged || target.remainingSec > nextDur) {
              target.remainingSec = nextDur;
            }
            if ('preset' in payload) {
              target.preset = sanitizeTimerPreset(payload.preset);
            }
          });
          break;
        case 'DELETE_TIMER':
          MultiTimerEngine.handleTimerDeleted(payload);
          StateStore.update((s) => {
            s.timers.items = s.timers.items.filter((t) => t.id !== payload);
          });
          break;
        case 'APPLY_TIMER_PRESET':
          StateStore.update((s) => {
            const preset = sanitizeTimerPreset(payload?.preset);
            if (preset) {
              s.chord.rootPc = preset.rootPc;
              s.chord.triadType = preset.triadType;
              s.filters.stringSet = preset.stringSet;
              s.filters.inversion = preset.inversion;
              s.metronome.bpm = preset.bpm;
              s.display.showCircleOfFifths = preset.showCircleOfFifths;
              s.voicing.stepIndex = 0;
            }
            if (payload?.switchToFretboard) {
              s.ui.activeTab = 'view-fretboard';
            }
          });
          break;
        case 'TOGGLE_TRAVERSAL':
          StateStore.update((s) => {
            s.voicing.traversalEnabled =
              typeof payload === 'boolean' ? payload : !s.voicing.traversalEnabled;
            s.voicing.stepIndex = 0;
          });
          break;
        case 'SET_VOICING_DIRECTION':
          StateStore.update((s) => {
            if (['up', 'down', 'up-down', 'crossing'].includes(payload)) {
              s.voicing.direction = payload;
              s.voicing.traversalEnabled = true;
              s.voicing.stepIndex = 0;
            }
          });
          break;
        case 'SET_VOICING_VIEW_STYLE':
          StateStore.update((s) => {
            if (payload === 'off') {
              s.voicing.traversalEnabled = false;
            } else {
              s.voicing.traversalEnabled = true;
              s.voicing.viewStyle = payload === 'step' ? 'step' : 'all';
            }
          });
          break;
        case 'SET_VOICING_STEP_INDEX':
          StateStore.update((s) => {
            s.voicing.stepIndex = Math.max(0, Number(payload) || 0);
          });
          break;
        case 'SET_AUTOPLAY_MS':
          StateStore.update((s) => {
            const ms = Number(payload);
            s.voicing.autoplayMs = [1500, 2500, 4000].includes(ms) ? ms : 2500;
          });
          break;
        case 'SET_METRO_BPM':
          StateStore.update((s) => {
            const nextBpm = Math.max(40, Math.min(240, Math.round(Number(payload) || 100)));
            s.metronome.bpm = nextBpm;
          });
          break;
        case 'NUDGE_METRO_BPM':
          StateStore.update((s) => {
            const nextBpm = Math.max(40, Math.min(240, s.metronome.bpm + (Number(payload) || 0)));
            s.metronome.bpm = nextBpm;
          });
          break;
        case 'SET_METRO_TIMESIG':
          StateStore.update((s) => {
            if (TIME_SIGNATURE_BEATS[payload]) {
              s.metronome.timeSignature = payload;
              s.metronome.beatStates = createDefaultBeatStates(payload);
            }
          });
          break;
        case 'SET_METRO_SUBDIV':
          StateStore.update((s) => {
            if (['quarter', 'eighth', 'triplet', 'sixteenth'].includes(payload)) {
              s.metronome.subdivision = payload;
            }
          });
          break;
        case 'SET_METRO_SYNC':
          StateStore.update((s) => {
            if (['straight', 'offbeat', 'dotted', 'swing', 'shuffle'].includes(payload)) {
              s.metronome.syncopation = payload;
            }
          });
          break;
        case 'CYCLE_METRO_BEAT':
          StateStore.update((s) => {
            const idx = Number(payload);
            if (idx >= 0 && idx < s.metronome.beatStates.length) {
              const cur = s.metronome.beatStates[idx];
              const curPos = VALID_BEAT_STATES.indexOf(cur);
              const nextState = VALID_BEAT_STATES[(curPos + 1) % VALID_BEAT_STATES.length];
              s.metronome.beatStates[idx] = nextState;
            }
          });
          break;
        case 'SET_CIRCLE_DIRECTION':
          StateStore.update((s) => {
            s.circle.direction = payload === 'fifth' ? 'fifth' : 'fourth';
          });
          break;
        case 'SET_CIRCLE_TRIGGER_MODE':
          StateStore.update((s) => {
            s.circle.triggerMode = payload === 'voicing' ? 'voicing' : 'bars';
          });
          break;
        case 'NUDGE_CIRCLE_CYCLES':
          StateStore.update((s) => {
            const nextVal = Math.max(1, Math.min(32, s.circle.cyclesPerChange + (Number(payload) || 0)));
            s.circle.cyclesPerChange = nextVal;
          });
          break;
        case 'SET_CIRCLE_AUTO_ENABLED':
          StateStore.update(
            (s) => {
              s.circle.autoEnabled =
                typeof payload === 'boolean' ? payload : !s.circle.autoEnabled;
            },
            { touchTimestamp: false }
          );
          break;
        case 'SET_ACTIVE_TAB':
          StateStore.update(
            (s) => {
              s.ui.activeTab = String(payload);
            },
            { touchTimestamp: false }
          );
          break;
        default:
          console.warn('未知的輸入動作：', actionType);
      }
    }

    function registerCustomInput(name, initializer) {
      if (!name || typeof initializer !== 'function') return false;
      customInputs.set(name, initializer({ dispatchAction, getState: StateStore.getState }));
      return true;
    }

    return {
      dispatchAction,
      registerCustomInput,
      listRegisteredInputs: () => Array.from(customInputs.keys())
    };
  })();

  /* ==========================================================================
   * 5. SVG 五度圈轉盤渲染器（CircleOfFifthsRenderer）
   *    旋轉轉盤概念：目前主音永遠平滑旋轉至 12 點鐘正上方，音名文字反向補償保持正向
   * ========================================================================== */
  const CircleOfFifthsRenderer = (() => {
    const SVG_NS = 'http://www.w3.org/2000/svg';

    function createEl(tag, attrs = {}) {
      const el = document.createElementNS(SVG_NS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      return el;
    }

    function polarToCartesian(cx, cy, radius, angleDeg) {
      const rad = (angleDeg * Math.PI) / 180;
      return {
        x: cx + radius * Math.cos(rad),
        y: cy + radius * Math.sin(rad)
      };
    }

    function describeRingWedge(cx, cy, rInner, rOuter, startDeg, endDeg) {
      const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
      const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
      const p3 = polarToCartesian(cx, cy, rInner, endDeg);
      const p4 = polarToCartesian(cx, cy, rInner, startDeg);

      return [
        `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
        `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
        `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
        `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
        'Z'
      ].join(' ');
    }

    // 計算最短路徑的累積旋轉角度，使目前主音平滑旋轉到 12 點鐘正上方
    function computeNextTurntableAngle(prevAngle, activeIdx) {
      const safeIdx = activeIdx >= 0 ? activeIdx : 0;
      const targetMod = (((-safeIdx * 30) % 360) + 360) % 360;
      if (!Number.isFinite(prevAngle)) {
        return -safeIdx * 30;
      }
      const currentMod = ((prevAngle % 360) + 360) % 360;
      let delta = targetMod - currentMod;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      return prevAngle + delta;
    }

    function createTurntableView(mode) {
      const isCompact = mode === 'compact';
      const size = isCompact ? 180 : 280;
      const cx = size / 2;
      const cy = isCompact ? 94 : 146;
      const outerR = isCompact ? 80 : 126;
      const midR = isCompact ? 38 : 83;
      const innerR = isCompact ? 38 : 50;

      const svg = createEl('svg', {
        viewBox: `0 0 ${size} ${size}`,
        class: isCompact ? 'mini-cof-svg' : 'circle-svg',
        role: 'group',
        'aria-label': isCompact ? '精簡主音五度圈轉盤' : '五度圈主音選擇轉盤'
      });

      const translateLayer = createEl('g', {
        transform: `translate(${cx}, ${cy})`
      });
      const wheelEl = createEl('g', { class: 'cof-wheel' });
      translateLayer.appendChild(wheelEl);

      const wedgeRefs = [];
      const uprightEls = [];

      MusicTheory.CIRCLE_OF_FIFTHS.forEach((entry, idx) => {
        const centerDeg = -90 + idx * 30;
        const startDeg = centerDeg - 15;
        const endDeg = centerDeg + 15;
        const shortMajor = isCompact && entry.pc === 6 ? 'F♯' : entry.majorLabel;

        const wedgeGroup = createEl('g', {
          class: isCompact ? 'mini-cof-wedge' : 'cof-wedge',
          role: 'button',
          tabindex: '0',
          'aria-label': isCompact
            ? `選擇主音 ${entry.majorLabel}`
            : `選擇主音 ${entry.majorLabel}（關係小調 ${entry.minorLabel}）`,
          'aria-pressed': 'false'
        });

        const outerPath = createEl('path', {
          d: describeRingWedge(0, 0, midR, outerR, startDeg, endDeg),
          class: 'cof-outer-path'
        });
        wedgeGroup.appendChild(outerPath);

        let innerPath = null;
        let innerText = null;
        if (!isCompact) {
          innerPath = createEl('path', {
            d: describeRingWedge(0, 0, innerR, midR - 2, startDeg, endDeg),
            stroke: '#0f172a',
            'stroke-width': 1.2
          });
          wedgeGroup.appendChild(innerPath);
        }

        const outerLabelPos = polarToCartesian(0, 0, (midR + outerR) / 2, centerDeg);
        const outerPosWrap = createEl('g', {
          transform: `translate(${outerLabelPos.x.toFixed(2)}, ${outerLabelPos.y.toFixed(2)})`
        });
        const outerUpright = createEl('g', { class: 'cof-label-upright' });
        const outerText = createEl('text', {
          x: 0,
          y: isCompact ? 4.5 : 5,
          'text-anchor': 'middle',
          'font-size': isCompact
            ? shortMajor.length > 1
              ? 12.5
              : 14
            : entry.majorLabel.length > 3
              ? 11
              : 14,
          'font-weight': 800,
          'pointer-events': 'none'
        });
        outerText.textContent = shortMajor;
        outerUpright.appendChild(outerText);
        outerPosWrap.appendChild(outerUpright);
        wedgeGroup.appendChild(outerPosWrap);
        uprightEls.push(outerUpright);

        if (!isCompact) {
          const innerLabelPos = polarToCartesian(0, 0, (innerR + midR - 2) / 2, centerDeg);
          const innerPosWrap = createEl('g', {
            transform: `translate(${innerLabelPos.x.toFixed(2)}, ${innerLabelPos.y.toFixed(2)})`
          });
          const innerUpright = createEl('g', { class: 'cof-label-upright' });
          innerText = createEl('text', {
            x: 0,
            y: 3.8,
            'text-anchor': 'middle',
            'font-size': 10,
            'pointer-events': 'none'
          });
          innerText.textContent = entry.minorLabel;
          innerUpright.appendChild(innerText);
          innerPosWrap.appendChild(innerUpright);
          wedgeGroup.appendChild(innerPosWrap);
          uprightEls.push(innerUpright);
        }

        wheelEl.appendChild(wedgeGroup);
        wedgeRefs.push({
          entry,
          idx,
          wedgeGroup,
          outerPath,
          innerPath,
          outerText,
          innerText
        });
      });

      // 外圈方向盤防滑刻度環（轉動時提供清楚的方向盤旋轉視覺回饋）
      const rimTicksGroup = createEl('g', { 'pointer-events': 'none', opacity: '0.55' });
      const tickCount = isCompact ? 12 : 24;
      for (let t = 0; t < tickCount; t++) {
        const deg = -90 + (360 / tickCount) * t;
        const pInner = polarToCartesian(0, 0, outerR + 1, deg);
        const pOuter = polarToCartesian(0, 0, outerR + (t % 2 === 0 ? 4.5 : 3), deg);
        rimTicksGroup.appendChild(
          createEl('line', {
            x1: pInner.x.toFixed(2),
            y1: pInner.y.toFixed(2),
            x2: pOuter.x.toFixed(2),
            y2: pOuter.y.toFixed(2),
            stroke: t % 2 === 0 ? '#64748b' : '#334155',
            'stroke-width': t % 2 === 0 ? 1.4 : 1,
            'stroke-linecap': 'round'
          })
        );
      }
      wheelEl.appendChild(rimTicksGroup);

      svg.appendChild(translateLayer);

      // 12 點鐘正上方固定指針（清楚標示目前主音永遠對準 12 點鐘頂點）
      const pointerHalfW = isCompact ? 5.5 : 7.5;
      const pointerTopY = isCompact ? 1.5 : 3;
      const pointerTipY = isCompact ? 11 : 16;
      svg.appendChild(
        createEl('polygon', {
          points: `${cx - pointerHalfW},${pointerTopY} ${cx + pointerHalfW},${pointerTopY} ${cx},${pointerTipY}`,
          fill: '#ef4444',
          stroke: '#fecaca',
          'stroke-width': isCompact ? 1 : 1.2,
          'pointer-events': 'none'
        })
      );

      // 中心資訊圓盤（清爽模式下點擊可快速開關自動換調）
      const centerGroup = createEl('g', { class: 'cof-center-hit' });
      const centerCircle = createEl('circle', {
        cx,
        cy,
        r: innerR - (isCompact ? 2 : 3),
        fill: '#0f172a',
        stroke: '#334155',
        'stroke-width': 1.5
      });
      centerGroup.appendChild(centerCircle);

      const centerChord = createEl('text', {
        x: cx,
        y: isCompact ? cy + 2 : cy - 3,
        'text-anchor': 'middle',
        fill: '#f8fafc',
        'font-weight': 800,
        'pointer-events': 'none'
      });
      centerGroup.appendChild(centerChord);

      const centerSub = createEl('text', {
        x: cx,
        y: isCompact ? cy + 16 : cy + 15,
        'text-anchor': 'middle',
        fill: '#94a3b8',
        'font-size': isCompact ? 9.5 : 10.5,
        'font-weight': 700,
        'pointer-events': 'none'
      });
      centerGroup.appendChild(centerSub);

      svg.appendChild(centerGroup);

      const view = {
        mode,
        size,
        cx,
        cy,
        svg,
        wheelEl,
        wedgeRefs,
        uprightEls,
        centerGroup,
        centerCircle,
        centerChord,
        centerSub,
        angle: Number.NaN,
        isDragging: false,
        suppressNextClick: false,
        lastCommittedPc: null,
        onSelectRoot: null,
        onCenterClick: null
      };

      const applyAngleImmediate = (deg) => {
        view.angle = deg;
        view.wheelEl.style.transform = `rotate(${deg}deg)`;
        const counterRot = `rotate(${-deg}deg)`;
        view.uprightEls.forEach((el) => {
          el.style.transform = counterRot;
        });
      };

      const normalizeDeltaDeg = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

      // 方向盤式觸控／滑鼠拖曳旋轉：手指按住五度圈直接轉動，即時切換 12 點鐘主音，放手磁吸對齊 30° 刻度
      let activePointerId = null;
      let dragStartWheelAngle = 0;
      let lastPointerAngle = 0;
      let totalDragDeg = 0;
      let centerClientX = 0;
      let centerClientY = 0;

      const getPointerAngle = (e) =>
        (Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX) * 180) / Math.PI;

      wheelEl.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const rect = svg.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        centerClientX = rect.left + (cx / size) * rect.width;
        centerClientY = rect.top + (cy / size) * rect.height;

        activePointerId = e.pointerId;
        dragStartWheelAngle = Number.isFinite(view.angle) ? view.angle : 0;
        lastPointerAngle = getPointerAngle(e);
        totalDragDeg = 0;
        view.isDragging = false;
        view.suppressNextClick = false;
        try {
          wheelEl.setPointerCapture(e.pointerId);
        } catch (_err) {
          // 忽略不支援 pointer capture 的情境
        }
      });

      wheelEl.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activePointerId) return;
        const curAngle = getPointerAngle(e);
        const stepDeg = normalizeDeltaDeg(curAngle - lastPointerAngle);
        lastPointerAngle = curAngle;
        totalDragDeg += stepDeg;

        if (!view.isDragging && Math.abs(totalDragDeg) >= 4.5) {
          view.isDragging = true;
          view.suppressNextClick = true;
          svg.classList.add('is-dragging');
        }

        if (view.isDragging) {
          e.preventDefault();
          const liveAngle = dragStartWheelAngle + totalDragDeg;
          applyAngleImmediate(liveAngle);

          const snappedIdx = ((-Math.round(liveAngle / 30)) % 12 + 12) % 12;
          const snappedPc = MusicTheory.CIRCLE_OF_FIFTHS[snappedIdx].pc;
          if (snappedPc !== view.lastCommittedPc) {
            view.lastCommittedPc = snappedPc;
            if (typeof view.onSelectRoot === 'function') {
              view.onSelectRoot(snappedPc);
            }
          }
        }
      });

      const finishWheelDrag = (e) => {
        if (e.pointerId !== activePointerId) return;
        activePointerId = null;
        try {
          wheelEl.releasePointerCapture(e.pointerId);
        } catch (_err) {
          // 忽略
        }
        if (view.isDragging) {
          view.isDragging = false;
          svg.classList.remove('is-dragging');
          const snappedAngle = Math.round(view.angle / 30) * 30;
          applyAngleImmediate(snappedAngle);
          const snappedIdx = ((-Math.round(snappedAngle / 30)) % 12 + 12) % 12;
          const snappedPc = MusicTheory.CIRCLE_OF_FIFTHS[snappedIdx].pc;
          if (snappedPc !== view.lastCommittedPc) {
            view.lastCommittedPc = snappedPc;
            if (typeof view.onSelectRoot === 'function') {
              view.onSelectRoot(snappedPc);
            }
          }
          setTimeout(() => {
            view.suppressNextClick = false;
          }, 80);
        }
      };

      wheelEl.addEventListener('pointerup', finishWheelDrag);
      wheelEl.addEventListener('pointercancel', finishWheelDrag);

      // iPadOS Safari 保底防捲動：拖曳方向盤期間阻止頁面跟隨滑動
      svg.addEventListener(
        'touchmove',
        (e) => {
          if (activePointerId !== null) e.preventDefault();
        },
        { passive: false }
      );

      // 額外支援滑鼠滾輪／觸控板微調旋轉方向盤
      let lastWheelStepTs = 0;
      svg.addEventListener(
        'wheel',
        (e) => {
          const now = Date.now();
          if (now - lastWheelStepTs < 110) return;
          if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
          e.preventDefault();
          lastWheelStepTs = now;
          const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
          const step = delta > 0 ? 1 : -1;
          const curPc =
            view.lastCommittedPc !== null ? view.lastCommittedPc : MusicTheory.CIRCLE_OF_FIFTHS[0].pc;
          const nextPc = MusicTheory.stepCircleOfFifths(curPc, step);
          if (typeof view.onSelectRoot === 'function') {
            view.onSelectRoot(nextPc);
          }
        },
        { passive: false }
      );

      wedgeRefs.forEach((ref) => {
        const handleSelect = () => {
          if (view.suppressNextClick) {
            view.suppressNextClick = false;
            return;
          }
          if (typeof view.onSelectRoot === 'function') view.onSelectRoot(ref.entry.pc);
        };
        ref.wedgeGroup.addEventListener('click', handleSelect);
        ref.wedgeGroup.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSelect();
          }
        });
      });

      centerGroup.addEventListener('click', () => {
        if (typeof view.onCenterClick === 'function') view.onCenterClick();
      });

      return view;
    }

    function updateTurntableView(containerEl, mode, triad, onSelectRoot, options = {}) {
      let view = containerEl._cofView;
      if (!view || view.mode !== mode || view.svg.parentElement !== containerEl) {
        view = createTurntableView(mode);
        containerEl.innerHTML = '';
        containerEl.appendChild(view.svg);
        containerEl._cofView = view;
      }

      view.onSelectRoot = onSelectRoot;
      view.onCenterClick = options.onCenterClick || null;
      view.lastCommittedPc = triad.rootPc;

      const isCompact = mode === 'compact';
      const activeIdx = MusicTheory.CIRCLE_OF_FIFTHS.findIndex((item) => item.pc === triad.rootPc);

      // 拖曳旋轉期間讓轉盤 1:1 跟隨手指不強制回彈；放手或點選後平滑旋轉使主音對準 12 點鐘
      if (!view.isDragging) {
        const nextAngle = computeNextTurntableAngle(view.angle, activeIdx);
        view.angle = nextAngle;
        view.wheelEl.style.transform = `rotate(${nextAngle}deg)`;
        const counterRot = `rotate(${-nextAngle}deg)`;
        view.uprightEls.forEach((el) => {
          el.style.transform = counterRot;
        });
      }

      view.wedgeRefs.forEach(({ entry, idx, wedgeGroup, outerPath, innerPath, outerText, innerText }) => {
        const isActive = entry.pc === triad.rootPc;
        const isNeighbor =
          activeIdx !== -1 &&
          (idx === (activeIdx + 1) % 12 || idx === (activeIdx + 11) % 12);

        wedgeGroup.setAttribute('aria-pressed', String(isActive));
        outerPath.setAttribute('fill', isActive ? '#ef4444' : isNeighbor ? '#1e324a' : '#1b263b');
        outerPath.setAttribute('stroke', isActive ? '#fecaca' : isNeighbor ? '#38bdf8' : '#0f172a');
        outerPath.setAttribute('stroke-width', String(isActive ? (isCompact ? 2 : 2.2) : isCompact ? 1.4 : 1.5));
        outerText.setAttribute('fill', isActive ? '#ffffff' : isNeighbor ? '#e0f2fe' : '#e2e8f0');

        if (innerPath) {
          innerPath.setAttribute('fill', isActive ? 'rgba(239, 68, 68, 0.22)' : '#111a2c');
        }
        if (innerText) {
          innerText.setAttribute('fill', isActive ? '#fecaca' : '#94a3b8');
          innerText.setAttribute('font-weight', isActive ? '700' : '500');
        }
      });

      const autoEnabled = Boolean(options.autoEnabled);
      const autoStatusText = options.autoStatusText || '';

      view.centerCircle.setAttribute('stroke', autoEnabled ? '#34d399' : '#334155');
      view.centerCircle.setAttribute('stroke-width', autoEnabled ? '2.2' : '1.5');
      view.centerChord.textContent = triad.shortSymbol;
      view.centerChord.setAttribute(
        'font-size',
        isCompact
          ? triad.shortSymbol.length > 4
            ? '12.5'
            : '15'
          : triad.shortSymbol.length > 4
            ? '16.5'
            : '19.5'
      );

      if (isCompact) {
        if (autoStatusText) {
          view.centerChord.setAttribute('y', String(94 - 2));
          view.centerSub.textContent = autoStatusText;
          view.centerSub.setAttribute('fill', '#6ee7b7');
        } else {
          view.centerChord.setAttribute('y', String(94 + 5));
          view.centerSub.textContent = '';
        }
      } else {
        view.centerSub.textContent = autoStatusText || triad.type.nameZh;
        view.centerSub.setAttribute('fill', autoEnabled ? '#6ee7b7' : '#94a3b8');
      }
    }

    function render(containerEl, triad, onSelectRoot, options = {}) {
      updateTurntableView(containerEl, 'full', triad, onSelectRoot, options);
    }

    // 清爽模式專用：單環精簡五度圈轉盤（僅 12 主音，移除內圈小三度，主音永遠置頂）
    function renderCompactMajorOnly(containerEl, triad, onSelectRoot, options = {}) {
      updateTurntableView(containerEl, 'compact', triad, onSelectRoot, options);
    }

    return { render, renderCompactMajorOnly };
  })();

  /* ==========================================================================
   * 6. 響應式 SVG 6 弦吉他指板渲染器（FretboardRenderer）
   *    支援：弦組過濾淡化(0.12)、把位範圍框選色塊、轉位指型細線連接、Up & Down 步進聚焦
   * ========================================================================== */
  const FretboardRenderer = (() => {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const SINGLE_INLAY_FRETS = new Set([3, 5, 7, 9, 15, 17, 19, 21]);
    const DOUBLE_INLAY_FRETS = new Set([12]);
    const ACCENT_FRET_NUMBERS = new Set([0, 3, 5, 7, 9, 12, 15, 17, 19, 21]);
    const DIMMED_OPACITY = 0.12;

    const ROLE_STYLES = {
      root: { fill: '#ef4444', stroke: '#fecaca', text: '#ffffff' },
      third: { fill: '#0ea5e9', stroke: '#bae6fd', text: '#ffffff' },
      fifth: { fill: '#f59e0b', stroke: '#fef08a', text: '#0f172a' }
    };

    const INVERSION_LINE_COLORS = {
      root: '#fca5a5',
      first: '#7dd3fc',
      second: '#fde68a'
    };

    function createEl(tag, attrs = {}) {
      const el = document.createElementNS(SVG_NS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      return el;
    }

    function render(containerEl, triad, options) {
      const {
        totalFrets,
        displayMode,
        filters,
        voicingState,
        effectiveStringSet,
        activeColumnVoicingIds,
        allMatchedVoicings,
        inRangeVoicings,
        activeVoicingId,
        selectedCellKey,
        onNoteTap,
        onVoicingTap
      } = options;

      const resolvedStringSet = effectiveStringSet || filters.stringSet;
      const hasStringSetFilter = resolvedStringSet !== 'all';
      const hasInversionFilter = filters.inversion !== 'all';
      const hasFretRangeBox = filters.minFret > 0 || filters.maxFret < totalFrets;
      const isTraversalMode = Boolean(voicingState.traversalEnabled);
      const isCrossingMode = isTraversalMode && voicingState.direction === 'crossing';
      const shouldDrawShapeLines = hasStringSetFilter || hasInversionFilter || isTraversalMode;

      const activeStringSet = new Set(
        hasStringSetFilter
          ? (MusicTheory.STRING_SETS[resolvedStringSet]?.strings || [1, 2, 3])
          : [1, 2, 3, 4, 5, 6]
      );
      const activeColumnSet =
        isCrossingMode && Array.isArray(activeColumnVoicingIds)
          ? new Set(activeColumnVoicingIds)
          : null;

      // 幾何尺寸配置（修長比例，在 1024×768 iPad 橫向一頁內完整呈現指板與行進列）
      const labelColWidth = 54;
      const openColWidth = 56;
      const nutWidth = 8;
      const fretWidth = totalFrets === 22 ? 68 : 70;
      const rightPad = 24;
      const topPad = isTraversalMode || hasFretRangeBox || shouldDrawShapeLines ? 38 : 20;
      const bottomNumHeight = 30;
      const stringGap = 38;

      const boardTop = topPad;
      const boardHeight = stringGap * 5 + 32;
      const firstStringY = boardTop + 16;
      const nutX = labelColWidth + openColWidth;
      const boardStartX = nutX + nutWidth;
      const boardWidth = totalFrets * fretWidth;

      const totalWidth = boardStartX + boardWidth + rightPad;
      const totalHeight = boardTop + boardHeight + bottomNumHeight;

      const getFretCenterX = (fret) =>
        fret === 0
          ? labelColWidth + openColWidth / 2
          : boardStartX + fret * fretWidth - fretWidth / 2;

      const getFretLeftEdge = (fret) =>
        fret === 0 ? labelColWidth : boardStartX + (fret - 1) * fretWidth;

      const getFretRightEdge = (fret) =>
        fret === 0 ? nutX : boardStartX + fret * fretWidth;

      const getStringY = (stringNumber) => firstStringY + (stringNumber - 1) * stringGap;

      const svg = createEl('svg', {
        viewBox: `0 0 ${totalWidth} ${totalHeight}`,
        class: 'fretboard-svg',
        role: 'img',
        'aria-label': `${triad.displayName} 吉他指板圖（0 至 ${totalFrets} 格）`
      });

      // 漸層定義
      const defs = createEl('defs');
      const woodGrad = createEl('linearGradient', { id: 'fb-wood-grad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
      woodGrad.appendChild(createEl('stop', { offset: '0%', 'stop-color': '#231e1b' }));
      woodGrad.appendChild(createEl('stop', { offset: '50%', 'stop-color': '#1b1715' }));
      woodGrad.appendChild(createEl('stop', { offset: '100%', 'stop-color': '#241f1c' }));
      defs.appendChild(woodGrad);

      const nutGrad = createEl('linearGradient', { id: 'fb-nut-grad', x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
      nutGrad.appendChild(createEl('stop', { offset: '0%', 'stop-color': '#cbd5e1' }));
      nutGrad.appendChild(createEl('stop', { offset: '50%', 'stop-color': '#f8fafc' }));
      nutGrad.appendChild(createEl('stop', { offset: '100%', 'stop-color': '#94a3b8' }));
      defs.appendChild(nutGrad);
      svg.appendChild(defs);

      // 開放弦區背景
      svg.appendChild(
        createEl('rect', {
          x: labelColWidth,
          y: boardTop,
          width: openColWidth,
          height: boardHeight,
          rx: 8,
          fill: '#131d30',
          stroke: '#273549',
          'stroke-width': 1
        })
      );

      // 指板主底板
      svg.appendChild(
        createEl('rect', {
          x: nutX,
          y: boardTop,
          width: nutWidth + boardWidth,
          height: boardHeight,
          rx: 6,
          fill: 'url(#fb-wood-grad)',
          stroke: '#3c342e',
          'stroke-width': 1.5
        })
      );

      // 弦組過濾背景高亮帶
      if (hasStringSetFilter) {
        const setNums = MusicTheory.STRING_SETS[resolvedStringSet].strings;
        const minStrY = getStringY(Math.min(...setNums)) - 17;
        const maxStrY = getStringY(Math.max(...setNums)) + 17;
        svg.appendChild(
          createEl('rect', {
            x: labelColWidth + 2,
            y: minStrY,
            width: openColWidth + nutWidth + boardWidth - 4,
            height: maxStrY - minStrY,
            rx: 6,
            fill: 'rgba(167, 139, 250, 0.08)',
            stroke: 'rgba(167, 139, 250, 0.28)',
            'stroke-width': 1
          })
        );
      }

      // 把位範圍框選半透明色塊與邊框
      if (hasFretRangeBox) {
        const boxX = getFretLeftEdge(filters.minFret);
        const boxRight = getFretRightEdge(filters.maxFret);
        const boxW = Math.max(24, boxRight - boxX);

        svg.appendChild(
          createEl('rect', {
            x: boxX,
            y: boardTop - 2,
            width: boxW,
            height: boardHeight + 4,
            rx: 7,
            fill: 'rgba(56, 189, 248, 0.11)',
            stroke: '#38bdf8',
            'stroke-width': 2,
            'stroke-dasharray': '6 4'
          })
        );

        // 若頂部無指型膠囊標籤時，於框選上方顯示把位區間文字避免重疊
        const willShowTopPills =
          shouldDrawShapeLines &&
          (isTraversalMode || hasStringSetFilter) &&
          inRangeVoicings.length > 0;
        if (!willShowTopPills) {
          const rangeLabel = createEl('text', {
            x: boxX + boxW / 2,
            y: boardTop - 12,
            'text-anchor': 'middle',
            fill: '#7dd3fc',
            'font-size': 12.5,
            'font-weight': 700
          });
          rangeLabel.textContent = `把位區間：第 ${filters.minFret}–${filters.maxFret} 格`;
          svg.appendChild(rangeLabel);
        }
      }

      // 上弦枕（Nut）
      svg.appendChild(
        createEl('rect', {
          x: nutX,
          y: boardTop,
          width: nutWidth,
          height: boardHeight,
          fill: 'url(#fb-nut-grad)'
        })
      );

      // 琴衍與品記圓點
      const midBoardY = boardTop + boardHeight / 2;
      for (let fret = 1; fret <= totalFrets; fret++) {
        const fretX = boardStartX + fret * fretWidth;
        const fretCenterX = fretX - fretWidth / 2;
        const inFretBox = fret >= filters.minFret && fret <= filters.maxFret;

        svg.appendChild(
          createEl('line', {
            x1: fretX,
            y1: boardTop + 1,
            x2: fretX,
            y2: boardTop + boardHeight - 1,
            stroke: fret === 12 ? '#94a3b8' : '#64748b',
            'stroke-width': fret === 12 ? 2.8 : 2,
            opacity: hasFretRangeBox && !inFretBox ? 0.45 : 1
          })
        );

        if (SINGLE_INLAY_FRETS.has(fret)) {
          svg.appendChild(
            createEl('circle', {
              cx: fretCenterX,
              cy: midBoardY,
              r: 7.5,
              fill: '#94a3b8',
              opacity: 0.25
            })
          );
        } else if (DOUBLE_INLAY_FRETS.has(fret)) {
          svg.appendChild(
            createEl('circle', {
              cx: fretCenterX,
              cy: firstStringY + stringGap * 1.5,
              r: 7.5,
              fill: '#cbd5e1',
              opacity: 0.3
            })
          );
          svg.appendChild(
            createEl('circle', {
              cx: fretCenterX,
              cy: firstStringY + stringGap * 3.5,
              r: 7.5,
              fill: '#cbd5e1',
              opacity: 0.3
            })
          );
        }
      }

      // 格數編號（0 ～ totalFrets）
      const fretNumY = boardTop + boardHeight + 23;
      for (let fret = 0; fret <= totalFrets; fret++) {
        const cx = getFretCenterX(fret);
        const isAccent = ACCENT_FRET_NUMBERS.has(fret);
        const inRange = fret >= filters.minFret && fret <= filters.maxFret;

        const numText = createEl('text', {
          x: cx,
          y: fretNumY,
          'text-anchor': 'middle',
          fill: hasFretRangeBox
            ? inRange
              ? '#7dd3fc'
              : '#475569'
            : isAccent
              ? '#e2e8f0'
              : '#64748b',
          'font-size': isAccent || (hasFretRangeBox && inRange) ? 14 : 12.5,
          'font-weight': isAccent || (hasFretRangeBox && inRange) ? 700 : 500
        });
        numText.textContent = String(fret);
        svg.appendChild(numText);
      }

      // 繪製 6 條弦（選定特定弦組時，其餘弦淡化至 opacity 0.12）
      MusicTheory.STANDARD_STRINGS.forEach((strInfo) => {
        const y = getStringY(strInfo.stringNumber);
        const isInSet = activeStringSet.has(strInfo.stringNumber);

        const strLabel = createEl('text', {
          x: labelColWidth - 12,
          y: y + 5,
          'text-anchor': 'end',
          fill: isInSet ? '#cbd5e1' : '#94a3b8',
          opacity: isInSet ? 1 : DIMMED_OPACITY + 0.13,
          'font-size': 13.5,
          'font-weight': 700
        });
        strLabel.textContent = `${strInfo.stringNumber} ${strInfo.label}`;
        svg.appendChild(strLabel);

        svg.appendChild(
          createEl('line', {
            x1: labelColWidth + 4,
            y1: y,
            x2: boardStartX + boardWidth,
            y2: y,
            stroke: strInfo.stringNumber >= 4 ? '#b8a99a' : '#cbd5e1',
            'stroke-width': strInfo.gauge,
            opacity: isInSet ? 0.88 : DIMMED_OPACITY
          })
        );
      });

      // 計算哪些 Close Voicing 指型與音點應高亮呈現
      const isStepFocus = isTraversalMode && voicingState.viewStyle === 'step';
      const highlightedCellKeys = new Set();
      const focusedCellKeys = new Set();
      const cellToVoicingMap = new Map();

      if (shouldDrawShapeLines) {
        inRangeVoicings.forEach((shape) => {
          const isFocusedShape = isTraversalMode && shape.id === activeVoicingId;
          const isInActiveColumn = !activeColumnSet || activeColumnSet.has(shape.id);
          const isShapeHighlighted = isStepFocus
            ? isFocusedShape
            : isInActiveColumn;

          shape.notes.forEach((n) => {
            const key = `${n.stringNumber}-${n.fret}`;
            if (isFocusedShape) {
              focusedCellKeys.add(key);
              cellToVoicingMap.set(key, shape);
            } else if (!cellToVoicingMap.has(key) && isInActiveColumn) {
              cellToVoicingMap.set(key, shape);
            }
            if (isShapeHighlighted) {
              highlightedCellKeys.add(key);
            }
          });
        });
      }

      // 繪製 Close Voicing 三音連線層（置於音點之下、弦線之上）
      if (shouldDrawShapeLines) {
        const linesLayer = createEl('g', { class: 'voicing-lines-layer' });

        // 先畫區間外或非聚焦的淡化連線，再畫高亮與聚焦連線，避免遮擋
        const sortedForDraw = [...allMatchedVoicings].sort((a, b) => {
          const score = (s) => {
            if (isTraversalMode && s.id === activeVoicingId) return 3;
            const inCol = !activeColumnSet || activeColumnSet.has(s.id);
            if (s.inFretRange && !isStepFocus && inCol) return 2;
            return 1;
          };
          return score(a) - score(b);
        });

        sortedForDraw.forEach((shape) => {
          const isFocused = isTraversalMode && shape.id === activeVoicingId;
          const inCol = !activeColumnSet || activeColumnSet.has(shape.id);
          const isActiveInView = shape.inFretRange && (!isStepFocus ? inCol : isFocused);
          const pointsStr = shape.notes
            .map((n) => `${getFretCenterX(n.fret).toFixed(1)},${getStringY(n.stringNumber).toFixed(1)}`)
            .join(' ');

          const lineColor = isFocused
            ? '#c4b5fd'
            : INVERSION_LINE_COLORS[shape.inversion.id] || '#94a3b8';

          linesLayer.appendChild(
            createEl('polyline', {
              points: pointsStr,
              fill: 'none',
              stroke: lineColor,
              'stroke-width': isFocused ? 4.2 : 2.8,
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              opacity: isFocused ? 0.92 : isActiveInView ? 0.62 : DIMMED_OPACITY
            })
          );
        });

        // 頂部把位標籤與方向箭頭（同弦組模式顯示各把位標籤；Crossing 跨弦模式僅於當前聚焦指型顯示單一清晰標籤）
        const showAllPills =
          !isCrossingMode &&
          inRangeVoicings.length > 0 &&
          (hasStringSetFilter || (isTraversalMode && inRangeVoicings.length <= 8));

        if (showAllPills) {
          const centers = inRangeVoicings.map((v) => {
            const xs = v.notes.map((n) => getFretCenterX(n.fret));
            return (Math.min(...xs) + Math.max(...xs)) / 2;
          });

          if (isTraversalMode && hasStringSetFilter) {
            for (let i = 0; i < centers.length - 1; i++) {
              const midX = (centers[i] + centers[i + 1]) / 2;
              const arrowSymbol =
                voicingState.direction === 'up'
                  ? '→'
                  : voicingState.direction === 'down'
                    ? '←'
                    : '⇄';
              const arrowText = createEl('text', {
                x: midX,
                y: 23,
                'text-anchor': 'middle',
                fill: '#a78bfa',
                'font-size': 14.5,
                'font-weight': 800,
                opacity: 0.8
              });
              arrowText.textContent = arrowSymbol;
              linesLayer.appendChild(arrowText);
            }
          }

          const totalCount = inRangeVoicings.length;
          inRangeVoicings.forEach((shape, idx) => {
            const isFocused = isTraversalMode && shape.id === activeVoicingId;
            const isDimmedPill = isStepFocus && !isFocused;
            const centerX = centers[idx];
            const displayNum =
              isTraversalMode && voicingState.direction === 'down'
                ? totalCount - idx
                : idx + 1;
            const shortInv =
              shape.inversion.id === 'root'
                ? '原位'
                : shape.inversion.id === 'first'
                  ? '一轉'
                  : '二轉';
            const pillLabel = isTraversalMode ? `#${displayNum} ${shortInv}` : shortInv;
            const pillWidth = isTraversalMode ? 68 : 48;

            const tagGroup = createEl('g', {
              opacity: isDimmedPill ? 0.25 : 1,
              cursor: isTraversalMode ? 'pointer' : 'default'
            });

            tagGroup.appendChild(
              createEl('rect', {
                x: centerX - pillWidth / 2,
                y: 6,
                width: pillWidth,
                height: 23,
                rx: 11.5,
                fill: isFocused ? '#7c3aed' : '#1e293b',
                stroke: isFocused ? '#ddd6fe' : '#475569',
                'stroke-width': isFocused ? 1.8 : 1.1
              })
            );

            const tagText = createEl('text', {
              x: centerX,
              y: 21.5,
              'text-anchor': 'middle',
              fill: isFocused ? '#ffffff' : '#cbd5e1',
              'font-size': 11.5,
              'font-weight': 700,
              'pointer-events': 'none'
            });
            tagText.textContent = pillLabel;
            tagGroup.appendChild(tagText);

            if (isTraversalMode) {
              tagGroup.addEventListener('click', () => {
                if (typeof onVoicingTap === 'function') onVoicingTap(idx);
              });
            }

            linesLayer.appendChild(tagGroup);
          });
        } else if (isTraversalMode) {
          // 全部弦組且把位較多時，僅於當前聚焦指型頂部顯示單一清晰標籤避免重疊
          const activeShape = inRangeVoicings.find((v) => v.id === activeVoicingId);
          if (activeShape) {
            const xs = activeShape.notes.map((n) => getFretCenterX(n.fret));
            const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
            const pillLabel = `${activeShape.stringSetId}弦 · ${activeShape.inversion.nameZh}`;
            const pillWidth = 112;

            linesLayer.appendChild(
              createEl('rect', {
                x: centerX - pillWidth / 2,
                y: 6,
                width: pillWidth,
                height: 23,
                rx: 11.5,
                fill: '#7c3aed',
                stroke: '#ddd6fe',
                'stroke-width': 1.8
              })
            );
            const tagText = createEl('text', {
              x: centerX,
              y: 21.5,
              'text-anchor': 'middle',
              fill: '#ffffff',
              'font-size': 11.5,
              'font-weight': 700
            });
            tagText.textContent = pillLabel;
            linesLayer.appendChild(tagText);
          }
        }

        svg.appendChild(linesLayer);
      }

      // 繪製音點層：依據弦組、把位範圍、轉位指型與單步聚焦決定高亮或淡化 (opacity: 0.12)
      const notesLayer = createEl('g', { class: 'fret-notes-layer' });

      MusicTheory.STANDARD_STRINGS.forEach((strInfo) => {
        const isInStringSet = activeStringSet.has(strInfo.stringNumber);

        for (let fret = 0; fret <= totalFrets; fret++) {
          const pc = (strInfo.openPc + fret) % 12;
          const tone = triad.toneByPc.get(pc);
          if (!tone) continue;

          const cellKey = `${strInfo.stringNumber}-${fret}`;
          const isInFretRange = fret >= filters.minFret && fret <= filters.maxFret;

          // 決定該音點是否高亮
          const isHighlighted = shouldDrawShapeLines
            ? highlightedCellKeys.has(cellKey)
            : isInStringSet && isInFretRange;

          const isFocusedNote = focusedCellKeys.has(cellKey);
          const isSelected = selectedCellKey === cellKey;
          const style = ROLE_STYLES[tone.role];
          const labelText = displayMode === 'degree' ? tone.degree : tone.noteName;
          const isOpenString = fret === 0;
          const cx = getFretCenterX(fret);
          const cy = getStringY(strInfo.stringNumber);

          const group = createEl('g', {
            class: 'fret-note-group',
            tabindex: isHighlighted ? '0' : '-1',
            role: 'button',
            opacity: isHighlighted ? 1 : DIMMED_OPACITY,
            'aria-label': `第 ${strInfo.stringNumber} 弦第 ${fret} 格：${tone.noteName}（${tone.roleName} ${tone.degree}）`
          });

          if (isSelected || isFocusedNote) {
            group.appendChild(
              createEl('circle', {
                cx,
                cy,
                r: 19.5,
                fill: 'none',
                stroke: isSelected ? '#ffffff' : '#c4b5fd',
                'stroke-width': isSelected ? 2.2 : 1.9,
                opacity: 0.92
              })
            );
          }

          group.appendChild(
            createEl('circle', {
              cx,
              cy,
              r: 15.5,
              fill: isOpenString ? '#0f172a' : style.fill,
              stroke: isOpenString ? style.fill : style.stroke,
              'stroke-width': isOpenString ? 3.2 : 2,
              class: 'note-circle'
            })
          );

          const textEl = createEl('text', {
            x: cx,
            y: cy + 5,
            'text-anchor': 'middle',
            fill: isOpenString ? style.stroke : style.text,
            'font-size': labelText.length >= 2 ? 13 : 14.5,
            'font-weight': 800,
            'pointer-events': 'none'
          });
          textEl.textContent = labelText;
          group.appendChild(textEl);

          const triggerSelect = () => {
            const matchedShape = cellToVoicingMap.get(cellKey) || null;
            if (isTraversalMode && matchedShape) {
              const matchedIdx = inRangeVoicings.findIndex((v) => v.id === matchedShape.id);
              if (matchedIdx !== -1 && typeof onVoicingTap === 'function') {
                onVoicingTap(matchedIdx, false);
              }
            }
            if (typeof onNoteTap === 'function') {
              onNoteTap({
                cellKey,
                stringNumber: strInfo.stringNumber,
                stringLabel: strInfo.label,
                fret,
                tone,
                voicing: matchedShape
              });
            }
          };

          group.addEventListener('click', triggerSelect);
          group.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              triggerSelect();
            }
          });

          notesLayer.appendChild(group);
        }
      });

      svg.appendChild(notesLayer);
      containerEl.innerHTML = '';
      containerEl.appendChild(svg);

      // 回傳聚焦把位的水平比例（供 0-22 格模式平滑捲動）
      const activeShape = isTraversalMode
        ? inRangeVoicings.find((v) => v.id === activeVoicingId)
        : null;
      if (activeShape) {
        const avgX =
          activeShape.notes.reduce((sum, n) => sum + getFretCenterX(n.fret), 0) /
          activeShape.notes.length;
        return { focusRatio: avgX / totalWidth };
      }
      if (hasFretRangeBox) {
        const midRangeX =
          (getFretLeftEdge(filters.minFret) + getFretRightEdge(filters.maxFret)) / 2;
        return { focusRatio: midRangeX / totalWidth };
      }
      return { focusRatio: null };
    }

    return { render };
  })();

  /* ==========================================================================
   * 7. 應用程式主控制器
   * ========================================================================== */
  const elNetworkStatus = document.getElementById('network-status');
  const elNetworkStatusText = document.getElementById('network-status-text');
  const elRailNetworkStatus = document.getElementById('rail-network-status');
  const elHudNetworkStatus = document.getElementById('hud-network-status');
  const elBtnCircleCcw = document.getElementById('btn-circle-ccw');
  const elBtnCircleCw = document.getElementById('btn-circle-cw');
  const elCircleStage = document.getElementById('circle-stage');
  const elRailCofSlot = document.getElementById('rail-cof-slot');
  const elBtnRailCirclePop = document.getElementById('btn-rail-circle-pop');
  const circleDirButtons = Array.from(document.querySelectorAll('.circle-dir-btn'));
  const circleTriggerButtons = Array.from(document.querySelectorAll('.circle-trigger-btn'));
  const elBtnCircleCyclesDec = document.getElementById('btn-circle-cycles-dec');
  const elBtnCircleCyclesInc = document.getElementById('btn-circle-cycles-inc');
  const elCircleCyclesValue = document.getElementById('circle-cycles-value');
  const elCircleAutoUnit = document.getElementById('circle-auto-unit');
  const elCircleAutoNextPill = document.getElementById('circle-auto-next-pill');
  const elBtnCircleAutoToggle = document.getElementById('btn-circle-auto-toggle');

  const elRootSelector = document.getElementById('root-selector');

  // 左側直向工作欄、收合態大型節拍燈與底部懸浮 Dock DOM 參照
  const elBtnRailMetroPlay = document.getElementById('btn-rail-metro-play');
  const elRailMetroPlayIcon = document.getElementById('rail-metro-play-icon');
  const elRailMetroPlayText = document.getElementById('rail-metro-play-text');
  const elRailBpmValue = document.getElementById('rail-bpm-value');
  const elRailBpmSub = document.getElementById('rail-bpm-sub');
  const elRailMetroDots = document.getElementById('rail-metro-dots');
  const elBtnRailMetroMore = document.getElementById('btn-rail-metro-more');
  const elBtnRailFilter = document.getElementById('btn-rail-filter');
  const elRailFilterLabel = document.getElementById('rail-filter-label');
  const elBtnRailSettings = document.getElementById('btn-rail-settings');

  const elBtnHudMetroPlay = document.getElementById('btn-hud-metro-play');
  const elHudMetroBpm = document.getElementById('hud-metro-bpm');
  const elHudMetroSub = document.getElementById('hud-metro-sub');
  const elHudBeatPads = document.getElementById('hud-beat-pads');

  const elBtnDockChord = document.getElementById('btn-dock-chord');
  const elDockChordLabel = document.getElementById('dock-chord-label');
  const elBtnDockFilter = document.getElementById('btn-dock-filter');
  const elBtnDockMetro = document.getElementById('btn-dock-metro');
  const elBtnDockVoicing = document.getElementById('btn-dock-voicing');
  const elDockVoicingLabel = document.getElementById('dock-voicing-label');
  const elBtnDockTimer = document.getElementById('btn-dock-timer');
  const elDockTimerLabel = document.getElementById('dock-timer-label');
  const elBtnDockSettings = document.getElementById('btn-dock-settings');

  const elBtnToggleRail = document.getElementById('btn-toggle-rail');
  const elBtnToggleRailIcon = document.getElementById('btn-toggle-rail-icon');
  const elBtnToggleRailText = document.getElementById('btn-toggle-rail-text');

  // 統一聚合彈出視窗層
  const elPopoverOverlay = document.getElementById('popover-overlay');
  const elPopChord = document.getElementById('pop-chord');
  const elPopFilter = document.getElementById('pop-filter');
  const elPopMetro = document.getElementById('pop-metro');
  const popCloseButtons = Array.from(document.querySelectorAll('.pop-close-btn'));

  // 進階節拍器彈窗內部 DOM 參照
  const elBtnMetroPlay = document.getElementById('btn-metro-play');
  const elMetroPlayIcon = document.getElementById('metro-play-icon');
  const elMetroPlayText = document.getElementById('metro-play-text');
  const elMetroBpmValue = document.getElementById('metro-bpm-value');
  const elBtnMetroTap = document.getElementById('btn-metro-tap');
  const elMetroBeatPads = document.getElementById('metro-beat-pads');
  const metroBpmButtons = Array.from(document.querySelectorAll('.metro-bpm-step'));
  const metroSigButtons = Array.from(document.querySelectorAll('.metro-sig-btn'));
  const metroSubdivButtons = Array.from(document.querySelectorAll('.metro-subdiv-btn'));
  const metroSyncButtons = Array.from(document.querySelectorAll('.metro-sync-btn'));

  const elBtnPresetFull = document.getElementById('btn-preset-full');
  const elBtnMinDec = document.getElementById('btn-min-dec');
  const elBtnMinInc = document.getElementById('btn-min-inc');
  const elBtnMaxDec = document.getElementById('btn-max-dec');
  const elBtnMaxInc = document.getElementById('btn-max-inc');
  const elLabelMinFret = document.getElementById('label-min-fret');
  const elLabelMaxFret = document.getElementById('label-max-fret');

  const elCloseVoicingBar = document.getElementById('close-voicing-bar');
  const elBtnToggleVoicingDrawer = document.getElementById('btn-toggle-voicing-drawer');
  const elVoicingDrawerBtnText = document.getElementById('voicing-drawer-btn-text');
  const elVoicingDrawerChevron = document.getElementById('voicing-drawer-chevron');
  const elBtnVoicingPrev = document.getElementById('btn-voicing-prev');
  const elBtnVoicingNext = document.getElementById('btn-voicing-next');
  const elBtnVoicingAutoplay = document.getElementById('btn-voicing-autoplay');
  const elVoicingStepLabel = document.getElementById('voicing-step-label');

  // Multi Timer（提案 1 課表分頁＋提案 3 底部快速展開列＋新增／編輯彈窗）DOM 參照
  const elTimerBottomDrawer = document.getElementById('timer-bottom-drawer');
  const elTimerBottomList = document.getElementById('timer-bottom-list');
  const elBtnToggleTimerDrawer = document.getElementById('btn-toggle-timer-drawer');
  const elTimerDrawerBtnText = document.getElementById('timer-drawer-btn-text');
  const elTimerDrawerChevron = document.getElementById('timer-drawer-chevron');
  const elBtnTimerSeqDrawer = document.getElementById('btn-timer-seq-drawer');
  const elBtnTimerManageJump = document.getElementById('btn-timer-manage-jump');

  const elTimerPageSummary = document.getElementById('timer-page-summary');
  const elBtnTimerSeqPage = document.getElementById('btn-timer-seq-page');
  const elBtnTimerResetAll = document.getElementById('btn-timer-reset-all');
  const elBtnTimerAdd = document.getElementById('btn-timer-add');
  const elTimerCardsGrid = document.getElementById('timer-cards-grid');

  const elTimerModal = document.getElementById('timer-modal');
  const elTimerModalTitle = document.getElementById('timer-modal-title');
  const elBtnTimerModalClose = document.getElementById('btn-timer-modal-close');
  const elTimerModalForm = document.getElementById('timer-modal-form');
  const elTimerEditId = document.getElementById('timer-edit-id');
  const elInputTimerName = document.getElementById('input-timer-name');
  const elInputTimerMin = document.getElementById('input-timer-min');
  const elInputTimerSec = document.getElementById('input-timer-sec');
  const elToggleTimerCapturePreset = document.getElementById('toggle-timer-capture-preset');
  const elTimerCaptureLabel = document.getElementById('timer-capture-label');
  const elBtnTimerModalCancel = document.getElementById('btn-timer-modal-cancel');
  const timerQuickDurButtons = Array.from(document.querySelectorAll('.btn-quick-dur'));

  const elChordTitle = document.getElementById('chord-title');
  const elChordTypeZh = document.getElementById('chord-type-zh');
  const elChordFormula = document.getElementById('chord-formula');
  const elBtnFocusMode = document.getElementById('btn-focus-mode');
  const elBtnFocusModeText = document.getElementById('btn-focus-mode-text');
  const elBtnLargeTones = document.getElementById('btn-large-tones');
  const elChordTonesHero = document.getElementById('chord-tones-hero');
  const elChordTonesLegend = document.getElementById('chord-tones-legend');
  const elNoteInspector = document.getElementById('note-inspector');
  const elFretboardScroll = document.getElementById('fretboard-scroll');
  const elFretboardStage = document.getElementById('fretboard-stage');
  const elFretboardModeHint = document.getElementById('fretboard-mode-hint');
  const elScrollHint = document.getElementById('scroll-hint');

  const elSelectAccidental = document.getElementById('select-accidental');
  const elSelectAutoplayMs = document.getElementById('select-autoplay-ms');
  const elSummaryChord = document.getElementById('summary-chord');
  const elSummaryDisplay = document.getElementById('summary-display');
  const elSummaryUpdatedAt = document.getElementById('summary-updated-at');
  const elSummarySwStatus = document.getElementById('summary-sw-status');
  const elSummaryStoragePersist = document.getElementById('summary-storage-persist');
  const elSummaryLastBackup = document.getElementById('summary-last-backup');

  // 雲端自動同步（GitHub Secret Gist）控制項
  const elSyncStatusBadge = document.getElementById('sync-status-badge');
  const elInputGistToken = document.getElementById('input-gist-token');
  const elBtnToggleTokenVis = document.getElementById('btn-toggle-token-vis');
  const elInputGistId = document.getElementById('input-gist-id');
  const elToggleAutoSync = document.getElementById('toggle-auto-sync');
  const elSummaryLastSync = document.getElementById('summary-last-sync');
  const elBtnSyncSave = document.getElementById('btn-sync-save');
  const elBtnSyncPull = document.getElementById('btn-sync-pull');
  const elBtnSyncPush = document.getElementById('btn-sync-push');
  const elBtnSyncClear = document.getElementById('btn-sync-clear');

  const elBtnExportHeader = document.getElementById('btn-export-json');
  const elBtnExportPanel = document.getElementById('btn-export-json-panel');
  const elInputImport = document.getElementById('input-import-json');
  const elBtnReset = document.getElementById('btn-reset-state');
  const elToast = document.getElementById('toast');

  const typeButtons = Array.from(document.querySelectorAll('.type-btn'));
  const displayButtons = Array.from(document.querySelectorAll('.seg-btn[data-display]'));
  const fretButtons = Array.from(document.querySelectorAll('.seg-btn[data-frets]'));
  const stringSetButtons = Array.from(document.querySelectorAll('.seg-btn[data-stringset]'));
  const inversionButtons = Array.from(document.querySelectorAll('.seg-btn[data-inversion]'));
  const rangePresetButtons = Array.from(document.querySelectorAll('.seg-btn[data-range-preset]'));
  const directionButtons = Array.from(document.querySelectorAll('.seg-btn[data-direction]'));
  const viewStyleButtons = Array.from(document.querySelectorAll('.seg-btn[data-viewstyle]'));
  const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));
  const tabViews = Array.from(document.querySelectorAll('.tab-view'));

  let selectedCellKey = null;
  let toastTimer = null;
  let autoplayTimer = null;
  let lastAutoScrollKey = null;
  let activeVisualBeat = -1;
  const circleAutoProgress = {
    seenFirstBeat: false,
    completedCycles: 0
  };

  function resetCircleAutoProgress(keepFirstBeat = false) {
    circleAutoProgress.completedCycles = 0;
    if (!keepFirstBeat) {
      circleAutoProgress.seenFirstBeat = false;
    }
  }

  function getCircleNextKeyLabel(state) {
    const step = state.circle.direction === 'fourth' ? -1 : 1;
    const nextPc = MusicTheory.stepCircleOfFifths(state.chord.rootPc, step);
    const entry = MusicTheory.CIRCLE_OF_FIFTHS.find((item) => item.pc === nextPc);
    return entry ? entry.majorLabel : '';
  }

  function getCircleCenterAutoStatus(state) {
    if (!state.circle.autoEnabled) return '';
    const icon = state.circle.direction === 'fourth' ? '↺' : '↻';
    const total = state.circle.cyclesPerChange;
    const isBars = state.circle.triggerMode === 'bars';
    const active = isBars ? MetronomeEngine.isPlaying() : Boolean(autoplayTimer);
    if (!active) return `${icon} 待命`;
    const currentStepNum = Math.min(total, circleAutoProgress.completedCycles + 1);
    return `${icon} ${currentStepNum}/${total}`;
  }

  function renderCircleAutoUi(state) {
    const circle = state.circle;
    const isFourth = circle.direction === 'fourth';
    const isBars = circle.triggerMode === 'bars';
    const nextKey = getCircleNextKeyLabel(state);

    circleDirButtons.forEach((btn) => {
      const active = btn.dataset.circleDir === circle.direction;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    circleTriggerButtons.forEach((btn) => {
      const active = btn.dataset.circleTrigger === circle.triggerMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    if (elCircleCyclesValue) {
      elCircleCyclesValue.textContent = String(circle.cyclesPerChange);
    }
    if (elBtnCircleCyclesDec) {
      elBtnCircleCyclesDec.disabled = circle.cyclesPerChange <= 1;
    }
    if (elBtnCircleCyclesInc) {
      elBtnCircleCyclesInc.disabled = circle.cyclesPerChange >= 32;
    }
    if (elCircleAutoUnit) {
      elCircleAutoUnit.textContent = isBars ? '小節換調' : '圈換調';
    }
    if (elCircleAutoNextPill) {
      elCircleAutoNextPill.textContent = `下調 ${nextKey}`;
    }

    if (elBtnCircleAutoToggle) {
      const enabled = Boolean(circle.autoEnabled);
      elBtnCircleAutoToggle.classList.toggle('is-running', enabled);
      elBtnCircleAutoToggle.setAttribute('aria-pressed', String(enabled));
      if (enabled) {
        const runningSource = isBars ? MetronomeEngine.isPlaying() : Boolean(autoplayTimer);
        const curNum = Math.min(circle.cyclesPerChange, circleAutoProgress.completedCycles + 1);
        const unit = isBars ? '小節' : '圈';
        elBtnCircleAutoToggle.textContent = runningSource
          ? `⏹ 停止換調 · 第 ${curNum}/${circle.cyclesPerChange} ${unit} → ${nextKey}`
          : `⏹ 停止換調（請啟動${isBars ? '節拍器' : '自動步進'}）`;
      } else {
        const dirText = isFourth ? '↺ 四度' : '↻ 五度';
        const unit = isBars ? '小節' : '圈';
        elBtnCircleAutoToggle.textContent = `▶ 啟動（每 ${circle.cyclesPerChange} ${unit} ${dirText}）`;
      }
    }
  }

  let activePopoverName = null;

  function openPopover(name) {
    if (!elPopoverOverlay) return;
    const sheets = { chord: elPopChord, filter: elPopFilter, metro: elPopMetro };
    if (!sheets[name]) return;
    activePopoverName = name;
    elPopoverOverlay.hidden = false;
    Object.entries(sheets).forEach(([k, el]) => {
      if (el) el.hidden = k !== name;
    });
    if (name === 'chord') {
      refreshCircleTurntablesOnly(StateStore.getState());
    }
  }

  function closePopover() {
    activePopoverName = null;
    if (elPopoverOverlay) elPopoverOverlay.hidden = true;
    if (elPopChord) elPopChord.hidden = true;
    if (elPopFilter) elPopFilter.hidden = true;
    if (elPopMetro) elPopMetro.hidden = true;
  }

  function refreshCircleTurntablesOnly(state) {
    const triad = MusicTheory.buildTriad(
      state.chord.rootPc,
      state.chord.triadType,
      state.display.accidentalPref
    );
    const cofOpts = {
      autoEnabled: Boolean(state.circle.autoEnabled),
      autoStatusText: getCircleCenterAutoStatus(state),
      onCenterClick: toggleCircleAutoCycle
    };
    const handleSelectRoot = (pc) => {
      selectedCellKey = null;
      resetCircleAutoProgress(MetronomeEngine.isPlaying());
      inputModule.dispatchAction('SET_ROOT', pc);
    };

    if (elRailCofSlot && state.ui.activeTab === 'view-fretboard') {
      CircleOfFifthsRenderer.renderCompactMajorOnly(
        elRailCofSlot,
        triad,
        handleSelectRoot,
        cofOpts
      );
    }
    if (elCircleStage && activePopoverName === 'chord') {
      CircleOfFifthsRenderer.render(
        elCircleStage,
        triad,
        handleSelectRoot,
        cofOpts
      );
    }
    if (elBtnRailCirclePop) {
      const autoOn = Boolean(state.circle.autoEnabled);
      elBtnRailCirclePop.classList.toggle('is-running', autoOn);
      elBtnRailCirclePop.textContent = autoOn ? '◎ 自動中' : '◎ 自動換調';
    }
    renderCircleAutoUi(state);
  }

  function toggleCircleAutoCycle() {
    const state = StateStore.getState();
    const nextEnabled = !state.circle.autoEnabled;
    resetCircleAutoProgress(false);

    if (nextEnabled) {
      inputModule.dispatchAction('SET_CIRCLE_AUTO_ENABLED', true);
      const latest = StateStore.getState();
      const dirText = latest.circle.direction === 'fourth' ? '↺ 四度進行' : '↻ 五度進行';
      if (latest.circle.triggerMode === 'bars') {
        if (!MetronomeEngine.isPlaying()) {
          MetronomeEngine.start();
        } else {
          circleAutoProgress.seenFirstBeat = true;
        }
        showToast(`已啟動自動換調：每 ${latest.circle.cyclesPerChange} 小節 ${dirText}`);
      } else {
        if (!autoplayTimer) {
          toggleAutoplay();
        }
        showToast(`已啟動自動換調：每 ${latest.circle.cyclesPerChange} 圈行進 ${dirText}`);
      }
      refreshCircleTurntablesOnly(StateStore.getState());
    } else {
      inputModule.dispatchAction('SET_CIRCLE_AUTO_ENABLED', false);
      showToast('已停止五度圈自動換調');
    }
  }

  const BEAT_STATE_LABELS = {
    strong: '強拍',
    normal: '正拍',
    sync: '切分',
    rest: '休止'
  };

  const SYNC_LABELS_SHORT = {
    straight: '直拍',
    offbeat: '反拍',
    dotted: '附點',
    swing: 'Swing',
    shuffle: 'Shuffle'
  };

  function updateMetronomePlayUi(playing) {
    const awaitingResume = !playing && MetronomeEngine.isAwaitingGestureResume();
    const metro = StateStore.getState()?.metronome;
    const bpmText = metro ? `${metro.bpm} BPM` : '100 BPM';

    if (elBtnMetroPlay) {
      elBtnMetroPlay.classList.toggle('is-playing', playing);
      elBtnMetroPlay.classList.toggle('is-awaiting-resume', awaitingResume);
      elBtnMetroPlay.setAttribute('aria-pressed', String(playing));
    }
    if (elMetroPlayIcon) elMetroPlayIcon.textContent = playing ? '⏹' : '▶';
    if (elMetroPlayText) {
      elMetroPlayText.textContent = playing ? '停止' : awaitingResume ? '續播' : '開始';
    }

    if (elBtnRailMetroPlay) {
      elBtnRailMetroPlay.classList.toggle('is-playing', playing);
      elBtnRailMetroPlay.classList.toggle('is-awaiting-resume', awaitingResume);
      elBtnRailMetroPlay.setAttribute('aria-pressed', String(playing));
    }
    if (elRailMetroPlayIcon) elRailMetroPlayIcon.textContent = playing ? '⏹' : '▶';
    if (elRailMetroPlayText) {
      elRailMetroPlayText.textContent = playing ? '停止節拍' : awaitingResume ? '點擊續播' : '開始節拍';
    }

    if (elBtnHudMetroPlay) {
      elBtnHudMetroPlay.classList.toggle('is-playing', playing);
      elBtnHudMetroPlay.classList.toggle('is-awaiting-resume', awaitingResume);
      elBtnHudMetroPlay.setAttribute('aria-pressed', String(playing));
    }
    if (elHudMetroBpm) {
      elHudMetroBpm.textContent = `${playing ? '⏹' : '▶'} ${bpmText}`;
    }

    if (elBtnDockMetro) {
      elBtnDockMetro.classList.toggle('is-playing', playing);
      elBtnDockMetro.innerHTML = `<span aria-hidden="true">${playing ? '⏹' : '▶'}</span><span>節拍器 ▴</span>`;
    }

    if (!playing) {
      resetCircleAutoProgress(false);
    }
    const latest = StateStore.getState();
    if (latest?.circle) {
      refreshCircleTurntablesOnly(latest);
    }
  }

  function highlightVisualBeatPad(beatIdx) {
    activeVisualBeat = beatIdx;
    if (elMetroBeatPads) {
      elMetroBeatPads.querySelectorAll('.sync-pad').forEach((pad, idx) => {
        pad.classList.toggle('is-beat-now', idx === beatIdx);
      });
    }
    if (elRailMetroDots) {
      elRailMetroDots.querySelectorAll('.rail-mdot').forEach((dot, idx) => {
        dot.classList.toggle('is-beat-now', idx === beatIdx);
      });
    }
    if (elHudBeatPads) {
      elHudBeatPads.querySelectorAll('.hud-beat-pad').forEach((pad, idx) => {
        pad.classList.toggle('is-beat-now', idx === beatIdx);
      });
    }

    // 節拍器小節自動換調：於每個小節第 1 拍（beatIdx === 0）累計並於達到循環次數時自動旋轉五度圈
    if (beatIdx === 0) {
      const state = StateStore.getState();
      if (state.circle.autoEnabled && state.circle.triggerMode === 'bars') {
        if (!circleAutoProgress.seenFirstBeat) {
          circleAutoProgress.seenFirstBeat = true;
          refreshCircleTurntablesOnly(state);
        } else {
          circleAutoProgress.completedCycles += 1;
          if (circleAutoProgress.completedCycles >= state.circle.cyclesPerChange) {
            circleAutoProgress.completedCycles = 0;
            const step = state.circle.direction === 'fourth' ? -1 : 1;
            selectedCellKey = null;
            inputModule.dispatchAction('STEP_CIRCLE_OF_FIFTHS', step);
          } else {
            refreshCircleTurntablesOnly(state);
          }
        }
      }
    }
  }

  function renderMetronomeUi(metro) {
    const syncName = SYNC_LABELS_SHORT[metro.syncopation] || '直拍';
    if (elMetroBpmValue) elMetroBpmValue.textContent = String(metro.bpm);
    if (elRailBpmValue) elRailBpmValue.textContent = String(metro.bpm);
    if (elRailBpmSub) elRailBpmSub.textContent = `BPM · ${syncName}`;
    if (elHudMetroSub) elHudMetroSub.textContent = `${metro.timeSignature} · ${syncName}`;

    metroSigButtons.forEach((btn) => {
      const active = btn.dataset.timesig === metro.timeSignature;
      btn.classList.toggle('is-metro-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    metroSubdivButtons.forEach((btn) => {
      const active = btn.dataset.subdiv === metro.subdivision;
      btn.classList.toggle('is-metro-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    metroSyncButtons.forEach((btn) => {
      const active = btn.dataset.sync === metro.syncopation;
      btn.classList.toggle('is-metro-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    const count = metro.beatStates.length;

    // 1. 進階彈窗內的互動拍點墊
    if (elMetroBeatPads) {
      elMetroBeatPads.className = `sync-pads beats-${count}`;
      elMetroBeatPads.innerHTML = '';

      metro.beatStates.forEach((beatState, idx) => {
        const pad = document.createElement('button');
        pad.type = 'button';
        pad.className = `btn sync-pad is-${beatState}${idx === activeVisualBeat ? ' is-beat-now' : ''}`;
        pad.dataset.beatIndex = String(idx);
        pad.setAttribute(
          'aria-label',
          `第 ${idx + 1} 拍：${BEAT_STATE_LABELS[beatState] || '正拍'}（點擊切換）`
        );

        const numSpan = document.createElement('span');
        numSpan.textContent = String(idx + 1);
        pad.appendChild(numSpan);

        const stateSmall = document.createElement('small');
        stateSmall.textContent = BEAT_STATE_LABELS[beatState] || '正拍';
        pad.appendChild(stateSmall);

        pad.addEventListener('click', () => {
          inputModule.dispatchAction('CYCLE_METRO_BEAT', idx);
        });

        elMetroBeatPads.appendChild(pad);
      });
    }

    // 2. 左側工作欄迷你拍點進度燈條
    if (elRailMetroDots) {
      elRailMetroDots.className = `rail-metro-dots beats-${count}`;
      elRailMetroDots.innerHTML = '';
      metro.beatStates.forEach((beatState, idx) => {
        const dot = document.createElement('span');
        dot.className = `rail-mdot is-${beatState}${idx === activeVisualBeat ? ' is-beat-now' : ''}`;
        elRailMetroDots.appendChild(dot);
      });
    }

    // 3. 收合態右上角大型視覺節拍燈格（點擊一樣可切換強拍／正拍／切分／休止）
    if (elHudBeatPads) {
      elHudBeatPads.className = `hud-beat-pads beats-${count}`;
      elHudBeatPads.innerHTML = '';
      metro.beatStates.forEach((beatState, idx) => {
        const pad = document.createElement('button');
        pad.type = 'button';
        pad.className = `hud-beat-pad is-${beatState}${idx === activeVisualBeat ? ' is-beat-now' : ''}`;
        pad.textContent = String(idx + 1);
        pad.title = `第 ${idx + 1} 拍：${BEAT_STATE_LABELS[beatState] || '正拍'}（點擊切換）`;
        pad.setAttribute('aria-label', pad.title);
        pad.addEventListener('click', () => {
          inputModule.dispatchAction('CYCLE_METRO_BEAT', idx);
        });
        elHudBeatPads.appendChild(pad);
      });
    }

    updateMetronomePlayUi(MetronomeEngine.isPlaying());
  }

  function formatTimerClock(totalSec) {
    const safe = Math.max(0, Math.floor(Number(totalSec) || 0));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  function buildCurrentPresetSnapshot(state) {
    return {
      rootPc: state.chord.rootPc,
      triadType: state.chord.triadType,
      stringSet: state.filters.stringSet,
      inversion: state.filters.inversion,
      bpm: state.metronome.bpm,
      showCircleOfFifths: Boolean(state.display.showCircleOfFifths)
    };
  }

  function describeTimerPreset(preset) {
    if (!preset) return '';
    const triad = MusicTheory.buildTriad(preset.rootPc, preset.triadType, 'auto');
    const setLabel =
      preset.stringSet === 'all'
        ? '全弦'
        : MusicTheory.STRING_SETS[preset.stringSet]?.label || preset.stringSet;
    const cofTag = preset.showCircleOfFifths ? ' · 五度圈' : '';
    return `${triad.shortSymbol} · ${setLabel} · ${preset.bpm} BPM${cofTag}`;
  }

  function openTimerModal(editItem = null) {
    if (!elTimerModal) return;
    const state = StateStore.getState();
    const currentSnapshotDesc = describeTimerPreset(buildCurrentPresetSnapshot(state));

    if (editItem) {
      elTimerModalTitle.textContent = '編輯練習計時器';
      elTimerEditId.value = editItem.id;
      elInputTimerName.value = editItem.name;
      elInputTimerMin.value = String(Math.floor(editItem.durationSec / 60));
      elInputTimerSec.value = String(editItem.durationSec % 60);
      elToggleTimerCapturePreset.checked = Boolean(editItem.preset);
      elTimerCaptureLabel.textContent = editItem.preset
        ? `保留／更新指板快照（目前指板：${currentSnapshotDesc}）`
        : `綁定目前指板快照（${currentSnapshotDesc}）`;
    } else {
      elTimerModalTitle.textContent = '新增練習計時器';
      elTimerEditId.value = '';
      elInputTimerName.value = '';
      elInputTimerMin.value = '5';
      elInputTimerSec.value = '0';
      elToggleTimerCapturePreset.checked = true;
      elTimerCaptureLabel.textContent = `綁定目前指板與節拍器快照（${currentSnapshotDesc}）`;
    }

    elTimerModal.hidden = false;
    setTimeout(() => elInputTimerName?.focus(), 30);
  }

  function closeTimerModal() {
    if (!elTimerModal) return;
    elTimerModal.hidden = true;
  }

  function updateTimerLiveDisplays() {
    const state = StateStore.getState();
    const items = state.timers.items;
    const isSeq = MultiTimerEngine.isSequential();
    const runningItems = items.filter((item) => MultiTimerEngine.isRunning(item.id));
    const primaryRunning = MultiTimerEngine.getPrimaryRunningItem();

    // 1. 更新側欄與底部 Dock「計時」按鈕（執行中直接顯示即時倒數）
    const isTimerOpen = Boolean(state.timers.drawerOpen);
    const hasRun = runningItems.length > 0;
    const timerBtnText = primaryRunning
      ? `${formatTimerClock(MultiTimerEngine.getRemainingSec(primaryRunning))}${runningItems.length > 1 ? ` +${runningItems.length - 1}` : ''}`
      : isTimerOpen
        ? '收合計時'
        : '計時';

    if (elBtnToggleTimerDrawer) {
      elBtnToggleTimerDrawer.classList.toggle('is-open', isTimerOpen);
      elBtnToggleTimerDrawer.classList.toggle('is-running', hasRun);
      elBtnToggleTimerDrawer.setAttribute('aria-expanded', String(isTimerOpen));
    }
    if (elTimerDrawerBtnText) {
      elTimerDrawerBtnText.textContent = timerBtnText;
    }
    if (elBtnDockTimer) {
      elBtnDockTimer.classList.toggle('is-open', isTimerOpen);
      elBtnDockTimer.classList.toggle('is-running', hasRun);
    }
    if (elDockTimerLabel) {
      elDockTimerLabel.textContent = timerBtnText;
    }

    // 2. 更新循序連播按鈕狀態（課表頁＋底部抽屜同步）
    if (elBtnTimerSeqPage) {
      elBtnTimerSeqPage.textContent = isSeq ? '⏹ 停止循序連播' : '▶ 循序連播全部';
      elBtnTimerSeqPage.setAttribute('aria-pressed', String(isSeq));
      elBtnTimerSeqPage.classList.toggle('btn-danger', isSeq);
      elBtnTimerSeqPage.classList.toggle('btn-primary', !isSeq);
    }
    if (elBtnTimerSeqDrawer) {
      elBtnTimerSeqDrawer.textContent = isSeq ? '⏹ 停連播' : '▶ 連播';
      elBtnTimerSeqDrawer.setAttribute('aria-pressed', String(isSeq));
      elBtnTimerSeqDrawer.classList.toggle('is-playing', isSeq);
    }

    // 3. 僅更新各組計時器數字、進度條與按鈕狀態（不觸發指板 SVG 重繪）
    items.forEach((item) => {
      const rem = MultiTimerEngine.getRemainingSec(item);
      const running = MultiTimerEngine.isRunning(item.id);
      const pct = item.durationSec > 0 ? Math.max(0, Math.min(100, ((item.durationSec - rem) / item.durationSec) * 100)) : 0;
      const clockText = formatTimerClock(rem);

      document.querySelectorAll(`[data-timer-card="${item.id}"]`).forEach((cardEl) => {
        cardEl.classList.toggle('is-running', running);
      });
      document.querySelectorAll(`[data-timer-clock="${item.id}"]`).forEach((clockEl) => {
        clockEl.textContent = clockText;
      });
      document.querySelectorAll(`[data-timer-progress="${item.id}"]`).forEach((barEl) => {
        barEl.style.width = `${pct.toFixed(1)}%`;
      });
      document.querySelectorAll(`[data-timer-toggle="${item.id}"]`).forEach((btnEl) => {
        const isCompact = btnEl.dataset.compact === '1';
        btnEl.textContent = running ? (isCompact ? '⏸' : '⏸ 暫停') : isCompact ? '▶' : '▶ 開始';
        btnEl.setAttribute('aria-pressed', String(running));
        btnEl.classList.toggle('btn-primary', !running);
        btnEl.classList.toggle('btn-secondary', running);
      });
    });

    if (elTimerPageSummary) {
      const totalMin = Math.round(items.reduce((acc, t) => acc + t.durationSec, 0) / 60);
      const totalDone = items.reduce((acc, t) => acc + (t.completedCount || 0), 0);
      if (isSeq && primaryRunning) {
        elTimerPageSummary.textContent = `循序連播中：${primaryRunning.name}（剩餘 ${formatTimerClock(MultiTimerEngine.getRemainingSec(primaryRunning))}）`;
      } else if (runningItems.length > 0) {
        elTimerPageSummary.textContent = `目前有 ${runningItems.length} 組計時器倒數中 · 課表總計 ${totalMin} 分鐘 · 累計完成 ${totalDone} 次`;
      } else {
        elTimerPageSummary.textContent = `共 ${items.length} 組練習項目（總計約 ${totalMin} 分鐘 · 累計完成 ${totalDone} 次）`;
      }
    }
  }

  function renderMultiTimers(state) {
    const items = state.timers.items;
    const isDrawerOpen = Boolean(state.timers.drawerOpen);

    if (elTimerBottomDrawer) {
      elTimerBottomDrawer.hidden = !isDrawerOpen;
    }

    // 1. 渲染提案 3：底部快速展開橫向列
    if (elTimerBottomList) {
      elTimerBottomList.innerHTML = '';
      if (items.length === 0) {
        const emptyHint = document.createElement('div');
        emptyHint.className = 'bottom-mt-chip';
        const span = document.createElement('span');
        span.className = 'bottom-mt-label';
        span.textContent = '尚未建立練習計時器，請點右側「⚙ 課表」新增';
        emptyHint.appendChild(span);
        elTimerBottomList.appendChild(emptyHint);
      } else {
        items.forEach((item) => {
          const running = MultiTimerEngine.isRunning(item.id);
          const rem = MultiTimerEngine.getRemainingSec(item);

          const chip = document.createElement('div');
          chip.className = `bottom-mt-chip${running ? ' is-running' : ''}`;
          chip.dataset.timerCard = item.id;

          const rowTop = document.createElement('div');
          rowTop.className = 'bottom-mt-row';

          const label = document.createElement('span');
          label.className = 'bottom-mt-label';
          label.textContent = item.name;
          label.title = item.preset ? `${item.name}（${describeTimerPreset(item.preset)}）` : item.name;
          rowTop.appendChild(label);

          const clock = document.createElement('span');
          clock.className = 'bottom-mt-clock';
          clock.dataset.timerClock = item.id;
          clock.textContent = formatTimerClock(rem);
          rowTop.appendChild(clock);
          chip.appendChild(rowTop);

          const controls = document.createElement('div');
          controls.className = 'bottom-mt-controls';

          const btnToggle = document.createElement('button');
          btnToggle.type = 'button';
          btnToggle.className = `btn ${running ? 'btn-secondary' : 'btn-primary'}`;
          btnToggle.dataset.timerToggle = item.id;
          btnToggle.dataset.compact = '1';
          btnToggle.setAttribute('aria-pressed', String(running));
          btnToggle.setAttribute('aria-label', `${running ? '暫停' : '開始'} ${item.name}`);
          btnToggle.textContent = running ? '⏸' : '▶';
          btnToggle.addEventListener('click', () => {
            MultiTimerEngine.toggleTimer(item.id);
          });
          controls.appendChild(btnToggle);

          const btnReset = document.createElement('button');
          btnReset.type = 'button';
          btnReset.className = 'btn btn-secondary';
          btnReset.setAttribute('aria-label', `重設 ${item.name}`);
          btnReset.textContent = '↺';
          btnReset.addEventListener('click', () => {
            MultiTimerEngine.resetTimer(item.id);
          });
          controls.appendChild(btnReset);

          if (item.preset) {
            const btnApply = document.createElement('button');
            btnApply.type = 'button';
            btnApply.className = 'btn btn-secondary';
            btnApply.style.flex = '1 1 auto';
            btnApply.title = `套用此項指板與節拍快照：${describeTimerPreset(item.preset)}`;
            btnApply.textContent = '🎯 套用';
            btnApply.addEventListener('click', () => {
              selectedCellKey = null;
              inputModule.dispatchAction('APPLY_TIMER_PRESET', {
                preset: item.preset,
                switchToFretboard: false
              });
              showToast(`已套用：${describeTimerPreset(item.preset)}`);
            });
            controls.appendChild(btnApply);
          }

          chip.appendChild(controls);
          elTimerBottomList.appendChild(chip);
        });
      }
    }

    // 2. 渲染提案 1：專屬 Multi Timer 課表管理分頁
    if (elTimerCardsGrid) {
      elTimerCardsGrid.innerHTML = '';
      items.forEach((item) => {
        const running = MultiTimerEngine.isRunning(item.id);
        const rem = MultiTimerEngine.getRemainingSec(item);
        const pct =
          item.durationSec > 0
            ? Math.max(0, Math.min(100, ((item.durationSec - rem) / item.durationSec) * 100))
            : 0;

        const card = document.createElement('article');
        card.className = `mt-card${running ? ' is-running' : ''}`;
        card.dataset.timerCard = item.id;

        const head = document.createElement('div');
        head.className = 'mt-card-head';

        const titleWrap = document.createElement('div');
        const h3 = document.createElement('h3');
        h3.className = 'mt-card-name';
        h3.textContent = item.name;
        titleWrap.appendChild(h3);

        if (item.preset) {
          const presetPill = document.createElement('span');
          presetPill.className = 'mt-card-preset';
          presetPill.textContent = `🎸 ${describeTimerPreset(item.preset)}`;
          titleWrap.appendChild(presetPill);
        }
        head.appendChild(titleWrap);

        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = item.completedCount > 0 ? `完成 ${item.completedCount} 次` : formatTimerClock(item.durationSec);
        head.appendChild(badge);
        card.appendChild(head);

        const timeDisplay = document.createElement('div');
        timeDisplay.className = 'mt-time-display';
        timeDisplay.dataset.timerClock = item.id;
        timeDisplay.textContent = formatTimerClock(rem);
        card.appendChild(timeDisplay);

        const track = document.createElement('div');
        track.className = 'mt-progress-track';
        const fill = document.createElement('div');
        fill.className = 'mt-progress-fill';
        fill.dataset.timerProgress = item.id;
        fill.style.width = `${pct.toFixed(1)}%`;
        track.appendChild(fill);
        card.appendChild(track);

        const actions = document.createElement('div');
        actions.className = 'mt-card-actions';

        const primaryRow = document.createElement('div');
        primaryRow.className = `mt-card-actions-primary${item.preset ? '' : ' is-single'}`;

        const btnToggle = document.createElement('button');
        btnToggle.type = 'button';
        btnToggle.className = `btn ${running ? 'btn-secondary' : 'btn-primary'}`;
        btnToggle.dataset.timerToggle = item.id;
        btnToggle.setAttribute('aria-pressed', String(running));
        btnToggle.textContent = running ? '⏸ 暫停' : '▶ 開始';
        btnToggle.addEventListener('click', () => {
          MultiTimerEngine.toggleTimer(item.id);
        });
        primaryRow.appendChild(btnToggle);

        if (item.preset) {
          const btnPractice = document.createElement('button');
          btnPractice.type = 'button';
          btnPractice.className = 'btn btn-secondary';
          btnPractice.textContent = '🎸 套用去練';
          btnPractice.addEventListener('click', () => {
            selectedCellKey = null;
            inputModule.dispatchAction('APPLY_TIMER_PRESET', {
              preset: item.preset,
              switchToFretboard: true
            });
            showToast(`已套用「${item.name}」設定並切換至指板`);
          });
          primaryRow.appendChild(btnPractice);
        }
        actions.appendChild(primaryRow);

        const secondaryRow = document.createElement('div');
        secondaryRow.className = 'mt-card-actions-secondary';

        const btnReset = document.createElement('button');
        btnReset.type = 'button';
        btnReset.className = 'btn btn-secondary';
        btnReset.setAttribute('aria-label', `重設 ${item.name}`);
        btnReset.textContent = '↺ 重設';
        btnReset.addEventListener('click', () => {
          MultiTimerEngine.resetTimer(item.id);
        });
        secondaryRow.appendChild(btnReset);

        const btnEdit = document.createElement('button');
        btnEdit.type = 'button';
        btnEdit.className = 'btn btn-secondary';
        btnEdit.setAttribute('aria-label', `編輯 ${item.name}`);
        btnEdit.textContent = '✎ 編輯';
        btnEdit.addEventListener('click', () => {
          openTimerModal(item);
        });
        secondaryRow.appendChild(btnEdit);

        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'btn btn-danger';
        btnDel.setAttribute('aria-label', `刪除 ${item.name}`);
        btnDel.textContent = '✕ 刪除';
        btnDel.addEventListener('click', () => {
          if (!confirm(`確定要刪除「${item.name}」計時器嗎？`)) return;
          inputModule.dispatchAction('DELETE_TIMER', item.id);
          showToast(`已刪除「${item.name}」`);
        });
        secondaryRow.appendChild(btnDel);

        actions.appendChild(secondaryRow);
        card.appendChild(actions);
        elTimerCardsGrid.appendChild(card);
      });

      // 末尾加上「＋ 新增自訂練習計時器」互動卡片
      const addCard = document.createElement('button');
      addCard.type = 'button';
      addCard.className = 'mt-card mt-add-card';
      addCard.innerHTML =
        '<span style="font-size:28px;line-height:1;">＋</span>' +
        '<strong style="font-size:15px;">新增自訂練習計時器</strong>' +
        '<span style="font-size:12.5px;color:var(--text-muted);">可綁定目前指板弦組、和弦與 BPM 快照</span>';
      addCard.addEventListener('click', () => openTimerModal(null));
      elTimerCardsGrid.appendChild(addCard);
    }

    updateTimerLiveDisplays();
  }

  function showToast(message) {
    if (!elToast) return;
    elToast.textContent = message;
    elToast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      elToast.hidden = true;
    }, 2600);
  }

  function formatDateTime(isoString) {
    if (!isoString) return '尚未紀錄';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '尚未紀錄';
    return d.toLocaleString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  }

  function getFileTimestamp() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return (
      `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-` +
      `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
    );
  }

  function stopAutoplay(silent = true) {
    if (autoplayTimer) {
      clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
    elBtnVoicingAutoplay.classList.remove('is-playing');
    elBtnVoicingAutoplay.setAttribute('aria-pressed', 'false');
    elBtnVoicingAutoplay.textContent = '▶ 自動步進';
    if (StateStore.getState().circle.triggerMode === 'voicing') {
      resetCircleAutoProgress(false);
      refreshCircleTurntablesOnly(StateStore.getState());
    }
    if (!silent) showToast('已停止自動步進');
  }

  function getPracticeContext(state) {
    const triad = MusicTheory.buildTriad(
      state.chord.rootPc,
      state.chord.triadType,
      state.display.accidentalPref
    );
    const isTraversalMode = Boolean(state.voicing.traversalEnabled);
    const isCrossingMode = isTraversalMode && state.voicing.direction === 'crossing';

    // 同弦組行進（Up / Down / Up & Down）：保留「全部弦」按鈕狀態，但實際行進預設鎖定 1-2-3 弦（或目前所選單一弦組）
    // Crossing Board 跨弦行進：一律在全部 4 組弦間同把位垂直跨弦
    const effectiveStringSet = isCrossingMode
      ? 'all'
      : isTraversalMode && state.filters.stringSet === 'all'
        ? '1-2-3'
        : state.filters.stringSet;

    const allMatchedVoicings = MusicTheory.findCloseVoicings(triad, {
      stringSet: effectiveStringSet,
      inversion: state.filters.inversion,
      totalFrets: state.fretboard.maxFrets,
      minFret: state.filters.minFret,
      maxFret: state.filters.maxFret
    });
    const inRangeVoicings = allMatchedVoicings.filter((v) => v.inFretRange);
    const sequence = MusicTheory.buildTraversalSequence(inRangeVoicings, state.voicing.direction, {
      minFret: state.filters.minFret,
      maxFret: state.filters.maxFret,
      totalFrets: state.fretboard.maxFrets
    });
    const safeStep = sequence.length > 0 ? state.voicing.stepIndex % sequence.length : 0;
    const currentStepEntry = sequence[safeStep] || null;
    const activeVoicing = currentStepEntry
      ? inRangeVoicings[currentStepEntry.voicingIndex] || null
      : null;

    return {
      triad,
      effectiveStringSet,
      isCrossingMode,
      allMatchedVoicings,
      inRangeVoicings,
      sequence,
      safeStep,
      currentStepEntry,
      activeVoicing,
      activeColumnVoicingIds: currentStepEntry?.columnVoicingIds || null
    };
  }

  function stepVoicing(delta) {
    const state = StateStore.getState();

    // 若原本在全指板模式直接點 ◀ / ▶，以開啟行進後的有效弦組計算序列並進入單步聚焦模式
    if (!state.voicing.traversalEnabled) {
      const nextCtx = getPracticeContext({
        ...state,
        voicing: { ...state.voicing, traversalEnabled: true }
      });
      if (nextCtx.sequence.length === 0) return;
      selectedCellKey = null;
      StateStore.update((s) => {
        s.voicing.traversalEnabled = true;
        s.voicing.viewStyle = 'step';
        s.voicing.stepIndex = delta < 0 ? nextCtx.sequence.length - 1 : 0;
      });
      return;
    }

    const { sequence } = getPracticeContext(state);
    if (sequence.length === 0) return;

    const nextStep = (state.voicing.stepIndex + delta + sequence.length) % sequence.length;
    selectedCellKey = null;
    inputModule.dispatchAction('SET_VOICING_STEP_INDEX', nextStep);
  }

  function toggleAutoplay() {
    if (autoplayTimer) {
      stopAutoplay(false);
      return;
    }

    const state = StateStore.getState();
    const { sequence } = getPracticeContext({
      ...state,
      voicing: { ...state.voicing, traversalEnabled: true }
    });
    if (sequence.length === 0) {
      showToast('目前條件下無完整把位，無法啟動自動步進');
      return;
    }

    // 僅有 1 組把位（例如鎖定單一轉位如原位 R）時：
    // 若五度圈已設為「行進」模式，直接自動連動五度圈換調並啟動步進；否則提示使用者可改「全部轉位」或切「行進換調」
    let autoLinkedCircle = false;
    if (sequence.length === 1) {
      if (state.circle.triggerMode === 'voicing') {
        if (!state.circle.autoEnabled) {
          inputModule.dispatchAction('SET_CIRCLE_AUTO_ENABLED', true);
          autoLinkedCircle = true;
        }
      } else {
        showToast('目前篩選下僅 1 組把位：請將轉位切為「全部」，或於五度圈選「行進」自動換調');
        return;
      }
    }

    // 啟動自動步進時自動切入單步聚焦模式
    const latestState = StateStore.getState();
    if (!latestState.voicing.traversalEnabled || latestState.voicing.viewStyle !== 'step') {
      inputModule.dispatchAction('SET_VOICING_VIEW_STYLE', 'step');
    }

    const intervalMs = latestState.voicing.autoplayMs || 2500;
    elBtnVoicingAutoplay.classList.add('is-playing');
    elBtnVoicingAutoplay.setAttribute('aria-pressed', 'true');
    elBtnVoicingAutoplay.textContent = '⏸ 暫停步進';

    if (autoLinkedCircle) {
      const dirText = latestState.circle.direction === 'fourth' ? '↺ 四度' : '↻ 五度';
      showToast(`已啟動自動步進並連動五度圈（每 ${latestState.circle.cyclesPerChange} 圈 ${dirText}）`);
    } else {
      showToast(`已啟動自動步進（每 ${(intervalMs / 1000).toFixed(1)} 秒）`);
    }

    autoplayTimer = setInterval(() => {
      const latest = StateStore.getState();
      if (!latest.voicing.traversalEnabled || latest.ui.activeTab !== 'view-fretboard') {
        stopAutoplay(true);
        return;
      }
      const { sequence: latestSeq } = getPracticeContext(latest);
      if (latestSeq.length === 0) return;

      if (latest.circle.autoEnabled && latest.circle.triggerMode === 'voicing') {
        const nextStep = (latest.voicing.stepIndex + 1) % latestSeq.length;
        if (nextStep === 0) {
          circleAutoProgress.completedCycles += 1;
          if (circleAutoProgress.completedCycles >= latest.circle.cyclesPerChange) {
            circleAutoProgress.completedCycles = 0;
            const step = latest.circle.direction === 'fourth' ? -1 : 1;
            selectedCellKey = null;
            inputModule.dispatchAction('STEP_CIRCLE_OF_FIFTHS', step);
            return;
          }
          stepVoicing(1);
          refreshCircleTurntablesOnly(StateStore.getState());
          return;
        }
      }
      stepVoicing(1);
    }, intervalMs);

    refreshCircleTurntablesOnly(StateStore.getState());
  }

  function buildRootSelectorButtons() {
    const fragment = document.createDocumentFragment();
    MusicTheory.ROOT_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'root-btn';
      btn.dataset.rootPc = String(opt.pc);
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');

      const mainSpan = document.createElement('span');
      mainSpan.textContent = opt.primary;
      btn.appendChild(mainSpan);

      if (opt.alt) {
        const altSpan = document.createElement('span');
        altSpan.className = 'root-alt';
        altSpan.textContent = opt.alt;
        btn.appendChild(altSpan);
        btn.setAttribute('aria-label', `${opt.primary} 或 ${opt.alt}`);
      } else {
        btn.setAttribute('aria-label', opt.primary);
      }

      btn.addEventListener('click', () => {
        selectedCellKey = null;
        inputModule.dispatchAction('SET_ROOT', opt.pc);
      });

      fragment.appendChild(btn);
    });
    elRootSelector.appendChild(fragment);
  }

  function scrollFretboardToRatio(ratio) {
    if (ratio === null || !elFretboardScroll) return;
    const maxScroll = elFretboardScroll.scrollWidth - elFretboardScroll.clientWidth;
    if (maxScroll <= 0) return;
    const targetLeft = Math.max(
      0,
      Math.min(maxScroll, ratio * elFretboardScroll.scrollWidth - elFretboardScroll.clientWidth / 2)
    );
    elFretboardScroll.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }

  function renderApp(state) {
    const {
      triad,
      effectiveStringSet,
      isCrossingMode,
      allMatchedVoicings,
      inRangeVoicings,
      sequence,
      safeStep,
      currentStepEntry,
      activeVoicing,
      activeColumnVoicingIds
    } = getPracticeContext(state);

    const isTraversalMode = Boolean(state.voicing.traversalEnabled);
    if (!isTraversalMode && autoplayTimer) {
      stopAutoplay(true);
    }

    // 1. 分頁切換
    tabButtons.forEach((btn) => {
      const active = btn.dataset.target === state.ui.activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    tabViews.forEach((view) => {
      const active = view.id === state.ui.activeTab;
      view.classList.toggle('is-active', active);
      view.hidden = !active;
    });

    // 2. 提案 B+C 融合雙態（展開左側直向欄 ↔ 收合滿寬純淨譜架＋底部懸浮 Dock）
    const isFretboardTab = state.ui.activeTab === 'view-fretboard';
    const isRailCollapsed = Boolean(state.display.focusMode) && isFretboardTab;
    const isFocusActive = isRailCollapsed;
    document.body.classList.toggle('is-fretboard-tab', isFretboardTab);
    document.body.classList.toggle('is-rail-collapsed', isRailCollapsed);
    document.body.classList.toggle('is-focus-mode', false);

    if (elBtnToggleRail) {
      elBtnToggleRail.classList.toggle('is-active', isRailCollapsed);
      elBtnToggleRail.setAttribute('aria-pressed', String(isRailCollapsed));
    }
    if (elBtnToggleRailIcon) {
      elBtnToggleRailIcon.textContent = isRailCollapsed ? '▶' : '◀';
    }
    if (elBtnToggleRailText) {
      elBtnToggleRailText.textContent = isRailCollapsed ? '展開側欄' : '收合側欄';
    }

    const isLargeTones = Boolean(state.display.largeChordTones) && isFretboardTab;
    document.body.classList.toggle('is-large-tones', isLargeTones);
    if (elBtnLargeTones) {
      elBtnLargeTones.classList.toggle('is-active', isLargeTones);
      elBtnLargeTones.setAttribute('aria-pressed', String(isLargeTones));
    }

    const isVoicingDrawerOpen = Boolean(state.voicing.drawerOpen);
    const isTimerDrawerOpen = Boolean(state.timers.drawerOpen);
    document.body.classList.toggle(
      'has-bottom-drawer',
      isFretboardTab && (isVoicingDrawerOpen || isTimerDrawerOpen)
    );

    if (elCloseVoicingBar) {
      elCloseVoicingBar.hidden = !isVoicingDrawerOpen;
    }
    if (elBtnToggleVoicingDrawer) {
      elBtnToggleVoicingDrawer.classList.toggle('is-open', isVoicingDrawerOpen);
      elBtnToggleVoicingDrawer.setAttribute('aria-expanded', String(isVoicingDrawerOpen));
    }
    if (elVoicingDrawerBtnText) {
      elVoicingDrawerBtnText.textContent = isVoicingDrawerOpen ? '收合行進' : '行進';
    }
    if (elBtnDockVoicing) {
      elBtnDockVoicing.classList.toggle('is-open', isVoicingDrawerOpen);
    }
    if (elDockVoicingLabel) {
      elDockVoicingLabel.textContent = isVoicingDrawerOpen ? '收合行進' : '行進';
    }
    if (elDockChordLabel) {
      elDockChordLabel.textContent = triad.displayName;
    }

    const hasActiveFilter =
      state.filters.stringSet !== 'all' ||
      state.filters.inversion !== 'all' ||
      state.filters.minFret > 0 ||
      state.filters.maxFret < state.fretboard.maxFrets;
    if (elBtnRailFilter) {
      elBtnRailFilter.classList.toggle('is-active', hasActiveFilter);
    }
    if (elRailFilterLabel) {
      elRailFilterLabel.textContent = hasActiveFilter ? '篩選中' : '篩選';
    }
    if (elBtnDockFilter) {
      elBtnDockFilter.classList.toggle('is-active', hasActiveFilter);
    }

    refreshCircleTurntablesOnly(state);

    // 3. 基本和弦與顯示控制列
    if (elRootSelector) {
      elRootSelector.querySelectorAll('.root-btn').forEach((btn) => {
        const active = Number(btn.dataset.rootPc) === state.chord.rootPc;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });
    }

    renderMetronomeUi(state.metronome);
    renderMultiTimers(state);

    typeButtons.forEach((btn) => {
      const active = btn.dataset.type === state.chord.triadType;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    displayButtons.forEach((btn) => {
      const active = btn.dataset.display === state.display.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    fretButtons.forEach((btn) => {
      const active = Number(btn.dataset.frets) === state.fretboard.maxFrets;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    // 4. 三大練習輔助模組控制狀態（弦組、轉位、把位範圍）
    stringSetButtons.forEach((btn) => {
      const active = btn.dataset.stringset === state.filters.stringSet;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    inversionButtons.forEach((btn) => {
      const active = btn.dataset.inversion === state.filters.inversion;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    const totalFrets = state.fretboard.maxFrets;
    const { minFret, maxFret } = state.filters;
    elBtnPresetFull.textContent = `0-${totalFrets} 全`;
    elLabelMinFret.textContent = String(minFret);
    elLabelMaxFret.textContent = String(maxFret);
    elBtnMinDec.disabled = minFret <= 0;
    elBtnMinInc.disabled = minFret >= totalFrets;
    elBtnMaxDec.disabled = maxFret <= 0;
    elBtnMaxInc.disabled = maxFret >= totalFrets;

    rangePresetButtons.forEach((btn) => {
      const preset = btn.dataset.rangePreset;
      let isMatch = false;
      if (preset === 'full') isMatch = minFret === 0 && maxFret === totalFrets;
      else if (preset === '0-4') isMatch = minFret === 0 && maxFret === 4;
      else if (preset === '5-9') isMatch = minFret === 5 && maxFret === 9;
      else if (preset === '9-13') isMatch = minFret === 9 && maxFret === 13;
      btn.classList.toggle('is-active', isMatch);
    });

    // 5. 下方「行進 Up & Down」常駐控制條狀態
    directionButtons.forEach((btn) => {
      const active = btn.dataset.direction === state.voicing.direction;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    const effectiveViewStyle = isTraversalMode ? state.voicing.viewStyle : 'off';
    viewStyleButtons.forEach((btn) => {
      const active = btn.dataset.viewstyle === effectiveViewStyle;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    if (activeVoicing && currentStepEntry) {
      let phaseIcon = currentStepEntry.phase === 'up' ? '▲ Up' : '▼ Down';
      if (isCrossingMode) {
        const colPrefix =
          currentStepEntry.columnCount > 1 ? `把位${currentStepEntry.columnIndex + 1} ` : '';
        phaseIcon =
          currentStepEntry.phase === 'cross-down'
            ? `${colPrefix}跨弦↓`
            : `${colPrefix}跨弦↑`;
      }
      const fretsText = activeVoicing.notes.map((n) => n.fret).join('-');
      const setTag =
        isCrossingMode || state.filters.stringSet === 'all'
          ? ` [${activeVoicing.stringSetId}弦]`
          : '';
      elVoicingStepLabel.textContent = isTraversalMode
        ? `${safeStep + 1}/${sequence.length} · ${phaseIcon} · ${activeVoicing.inversion.nameZh}${setTag} (${fretsText})`
        : `共 ${inRangeVoicings.length} 把位 · 按 ▶ 開始步進`;
      elBtnVoicingPrev.disabled = sequence.length <= 1;
      elBtnVoicingNext.disabled = sequence.length <= 1;
      // 只要至少有 1 組把位（或正在播放中）就保持「自動步進」可點擊，避免單轉位搭配五度圈換調時被鎖死
      elBtnVoicingAutoplay.disabled = !autoplayTimer && sequence.length === 0;
    } else {
      elVoicingStepLabel.textContent = '目前條件無完整把位';
      elBtnVoicingPrev.disabled = true;
      elBtnVoicingNext.disabled = true;
      elBtnVoicingAutoplay.disabled = true;
    }

    elSelectAccidental.value = state.display.accidentalPref;
    elSelectAutoplayMs.value = String(state.voicing.autoplayMs);

    // 6. 極簡和弦標題與組成音圖例
    elChordTitle.textContent = triad.displayName;
    if (elChordTypeZh) {
      elChordTypeZh.hidden = true;
    }
    elChordFormula.textContent = triad.type.formula;

    elChordTonesLegend.innerHTML = '';
    triad.tones.forEach((tone) => {
      const pill = document.createElement('span');
      pill.className = `tone-pill tone-pill-${tone.role}`;

      const swatch = document.createElement('span');
      swatch.className = 'tone-swatch';
      swatch.setAttribute('aria-hidden', 'true');
      pill.appendChild(swatch);

      const text = document.createElement('span');
      text.textContent = isFocusActive
        ? `${tone.degree} · ${tone.noteName}`
        : `${tone.roleName} ${tone.noteName} (${tone.degree})`;
      pill.appendChild(text);

      elChordTonesLegend.appendChild(pill);
    });

    if (elChordTonesHero) {
      elChordTonesHero.hidden = !isLargeTones;
      elChordTonesHero.innerHTML = '';
      if (isLargeTones) {
        const HERO_INTERVAL_EN = {
          R: 'Root',
          '3': 'Major 3rd',
          '♭3': 'Minor 3rd',
          '5': 'Perfect 5th',
          '♭5': 'Dim 5th',
          '♯5': 'Aug 5th'
        };

        triad.tones.forEach((tone) => {
          const card = document.createElement('div');
          card.className = `tone-hero-card tone-hero-card-${tone.role}`;

          const dot = document.createElement('span');
          dot.className = 'tone-hero-dot';
          dot.setAttribute('aria-hidden', 'true');
          card.appendChild(dot);

          const noteEl = document.createElement('span');
          noteEl.className = 'tone-hero-note';
          const baseLetter = tone.noteName.slice(0, 1);
          const accidental = tone.noteName.slice(1);
          noteEl.appendChild(document.createTextNode(baseLetter));
          if (accidental) {
            const accEl = document.createElement('span');
            accEl.className = 'tone-hero-acc';
            accEl.textContent = accidental;
            noteEl.appendChild(accEl);
          }
          card.appendChild(noteEl);

          const metaEl = document.createElement('div');
          metaEl.className = 'tone-hero-meta';

          const roleEl = document.createElement('span');
          roleEl.className = 'tone-hero-role';
          roleEl.textContent = HERO_INTERVAL_EN[tone.degree] || tone.roleName;
          metaEl.appendChild(roleEl);

          const degreeEl = document.createElement('span');
          degreeEl.className = 'tone-hero-degree';
          degreeEl.textContent = `(${tone.degree})`;
          metaEl.appendChild(degreeEl);

          card.appendChild(metaEl);
          elChordTonesHero.appendChild(card);
        });
      }
    }

    if (!selectedCellKey) {
      if (isTraversalMode && activeVoicing) {
        const shortInvName =
          activeVoicing.inversion.id === 'root'
            ? '原位'
            : activeVoicing.inversion.id === 'first'
              ? '一轉'
              : '二轉';
        const voicingDesc = activeVoicing.notes
          .map((n) => `${n.stringNumber}弦${n.fret}(${n.tone.noteName})`)
          .join(' · ');
        elNoteInspector.textContent = isFocusActive
          ? `${shortInvName}：${voicingDesc}`
          : `${activeVoicing.inversion.nameZh}：${activeVoicing.notes
              .map((n) => `${n.stringNumber}弦${n.fret}格(${n.tone.noteName})`)
              .join(' · ')}`;
      } else if (state.filters.stringSet !== 'all' || state.filters.inversion !== 'all') {
        elNoteInspector.textContent = `符合條件：共 ${inRangeVoicings.length} 組 Close Voicing`;
      } else {
        elNoteInspector.textContent = '點擊指板音點查看弦格資訊';
      }
    }

    // 7. 渲染 6 弦吉他指板
    const isExtended = totalFrets === 22;
    elFretboardStage.classList.toggle('is-extended', isExtended);
    elFretboardStage.classList.toggle('is-standard', !isExtended);
    elScrollHint.hidden = !isExtended;

    const setDesc =
      state.filters.stringSet === 'all'
        ? isTraversalMode && !isCrossingMode
          ? '全部弦（行進鎖定 1-2-3 弦）'
          : '全部弦'
        : MusicTheory.STRING_SETS[state.filters.stringSet].label;
    const invDesc =
      state.filters.inversion === 'all'
        ? '全部轉位'
        : MusicTheory.INVERSIONS[state.filters.inversion].fullLabel;
    const rangeDesc = `第 ${minFret}–${maxFret} 格`;
    if (elFretboardModeHint) {
      if (isCrossingMode) {
        elFretboardModeHint.textContent = `跨弦行進（Crossing Board）：同把位垂直跨 4-5-6 ↔ 1-2-3 弦 · ${invDesc} · ${rangeDesc}`;
      } else {
        elFretboardModeHint.textContent =
          state.filters.stringSet !== 'all' ||
          state.filters.inversion !== 'all' ||
          minFret > 0 ||
          maxFret < totalFrets ||
          isTraversalMode
            ? `篩選中：${setDesc} · ${invDesc} · ${rangeDesc}（符合 ${inRangeVoicings.length} 組 Close Voicing，格差 ≤ 5）`
            : '由上至下：第 1 弦 (E) → 第 6 弦 (E)｜標準調弦';
      }
    }

    const renderMeta = FretboardRenderer.render(elFretboardStage, triad, {
      totalFrets,
      displayMode: state.display.mode,
      filters: state.filters,
      voicingState: state.voicing,
      effectiveStringSet,
      activeColumnVoicingIds,
      allMatchedVoicings,
      inRangeVoicings,
      activeVoicingId: activeVoicing ? activeVoicing.id : null,
      selectedCellKey,
      onVoicingTap: (vIdx, shouldRerender = true) => {
        const matchedStep = sequence.findIndex((item) => item.voicingIndex === vIdx);
        if (matchedStep !== -1 && matchedStep !== state.voicing.stepIndex) {
          if (shouldRerender) selectedCellKey = null;
          inputModule.dispatchAction('SET_VOICING_STEP_INDEX', matchedStep);
        }
      },
      onNoteTap: (hit) => {
        selectedCellKey = hit.cellKey;
        const fretDesc = hit.fret === 0 ? '空弦（第 0 格）' : `第 ${hit.fret} 格`;
        const extra = hit.voicing
          ? ` [${hit.voicing.stringSetId}弦 · ${hit.voicing.inversion.nameZh}]`
          : '';
        elNoteInspector.textContent = `第 ${hit.stringNumber} 弦 (${hit.stringLabel}) ${fretDesc}：${hit.tone.noteName} · ${hit.tone.roleName} (${hit.tone.degree})${extra}`;
        renderApp(StateStore.getState());
      }
    });

    // 在 0-22 格模式自動捲動至框選區間或當前步進把位
    const scrollKey = `${isTraversalMode}-${state.filters.stringSet}-${minFret}-${maxFret}-${safeStep}`;
    if (scrollKey !== lastAutoScrollKey) {
      lastAutoScrollKey = scrollKey;
      if (renderMeta.focusRatio !== null) {
        scrollFretboardToRatio(renderMeta.focusRatio);
      }
    }

    // 8. 設定頁摘要
    elSummaryChord.textContent = `${triad.displayName}（${triad.tones.map((t) => t.noteName).join(' - ')}）`;
    elSummaryDisplay.textContent = `${setDesc} / ${invDesc} / ${rangeDesc}`;
    elSummaryUpdatedAt.textContent = formatDateTime(state.updatedAt);
    elSummaryLastBackup.textContent = state.meta.lastBackupAt
      ? `上次備份：${formatDateTime(state.meta.lastBackupAt)}`
      : '尚未備份';
  }

  function exportAppStateJson() {
    const exportedAt = new Date().toISOString();
    StateStore.update(
      (s) => {
        s.meta.lastBackupAt = exportedAt;
      },
      { touchTimestamp: false }
    );

    const snapshot = StateStore.getState();
    const jsonText = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `guitar-triad-trainer-backup-${getFileTimestamp()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已匯出 JSON 備份檔');
  }

  function importAppStateJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object' || !parsed.chord) {
          showToast('匯入失敗：這不是有效的吉他三和弦練習器備份檔');
          return;
        }
        stopAutoplay(true);
        MultiTimerEngine.stopAllSilent();
        selectedCellKey = null;
        StateStore.replaceState(parsed);
        showToast('已成功還原 JSON 備份設定');
      } catch (err) {
        console.error('匯入 JSON 備份失敗：', err);
        showToast('匯入失敗：JSON 檔案格式錯誤');
      } finally {
        elInputImport.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function getDetailedNetworkStatusText() {
    const isOnline = navigator.onLine;
    const syncInfo = CloudSyncAdapter.getStatus();
    if (!isOnline) return '離線模式（本機自動儲存正常運作）';
    if (syncInfo.status === 'syncing') return '雲端同步中...';
    if (syncInfo.configured && syncInfo.status === 'synced') {
      return '已連線 · GitHub Gist 已同步';
    }
    if (syncInfo.configured && syncInfo.status === 'error') {
      return '已連線 · 雲端同步異常（請至設定頁檢查 Token）';
    }
    return '已連線';
  }

  function updateNetworkStatus() {
    const isOnline = navigator.onLine;
    const syncInfo = CloudSyncAdapter.getStatus();
    const isSyncing = isOnline && syncInfo.status === 'syncing';
    const statusText = getDetailedNetworkStatusText();

    [elNetworkStatus, elRailNetworkStatus, elHudNetworkStatus].forEach((el) => {
      if (!el) return;
      el.classList.toggle('status-online', isOnline && !isSyncing);
      el.classList.toggle('status-syncing', isSyncing);
      el.classList.toggle('status-offline', !isOnline);
      el.title = statusText;
      el.setAttribute('aria-label', statusText);
    });
    if (elNetworkStatusText) {
      elNetworkStatusText.textContent = statusText;
    }
  }

  function renderSyncUi(syncStatus) {
    if (!elSyncStatusBadge) return;
    elSyncStatusBadge.textContent = syncStatus.message;
    elSyncStatusBadge.className = 'badge';

    if (syncStatus.status === 'synced') {
      elSyncStatusBadge.classList.add('badge-success');
    } else if (syncStatus.status === 'syncing') {
      elSyncStatusBadge.classList.add('badge-info');
    } else if (syncStatus.status === 'pending') {
      elSyncStatusBadge.classList.add('badge-warn');
    } else if (syncStatus.status === 'error') {
      elSyncStatusBadge.classList.add('badge-error');
    }

    if (document.activeElement !== elInputGistId && syncStatus.gistId) {
      elInputGistId.value = syncStatus.gistId;
    }

    elSummaryLastSync.textContent = syncStatus.lastSyncedAt
      ? formatDateTime(syncStatus.lastSyncedAt)
      : '尚未同步';

    const busy = syncStatus.status === 'syncing';
    elBtnSyncSave.disabled = busy;
    elBtnSyncPull.disabled = busy || !syncStatus.configured;
    elBtnSyncPush.disabled = busy || !syncStatus.configured;
    elBtnSyncClear.disabled = busy || !syncStatus.configured;

    updateNetworkStatus();
  }

  function populateSyncFormFromConfig() {
    const cfg = CloudSyncAdapter.getConfig();
    elInputGistToken.value = cfg.token;
    elInputGistId.value = cfg.gistId;
    elToggleAutoSync.checked = cfg.autoSync;
    renderSyncUi(CloudSyncAdapter.getStatus());
  }

  async function initStoragePersistence() {
    const result = await StoragePersistence.requestPersistence();
    if (elSummaryStoragePersist) {
      elSummaryStoragePersist.textContent = result.statusText;
    }
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      elSummarySwStatus.textContent = '瀏覽器不支援';
      return;
    }

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./service-worker.js', { scope: './' })
        .then((reg) => {
          elSummarySwStatus.textContent = reg.active ? '已就緒（離線可用）' : '已註冊（啟用中）';
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'activated') {
                elSummarySwStatus.textContent = '已更新至最新版';
              }
            });
          });
        })
        .catch((err) => {
          console.warn('Service Worker 註冊失敗（本機 file:// 開啟屬正常現象）：', err);
          elSummarySwStatus.textContent = '需 HTTPS / GitHub Pages';
        });
    });
  }

  function bindEvents() {
    window.addEventListener('online', () => {
      updateNetworkStatus();
      showToast('已恢復網路連線');
      const syncStatus = CloudSyncAdapter.getStatus();
      if (syncStatus.configured && syncStatus.autoSync) {
        CloudSyncAdapter.syncNow({ mode: 'auto', silent: true }).then((res) => {
          if (res.ok && res.action === 'pulled') {
            showToast('已從雲端自動同步最新設定');
          } else if (res.ok && (res.action === 'pushed' || res.action === 'created')) {
            showToast('離線變更已自動備份至雲端');
          }
        });
      }
    });

    window.addEventListener('offline', () => {
      updateNetworkStatus();
      showToast('目前為離線模式，仍可正常練習與自動儲存');
    });

    // GitHub Secret Gist 同步表單互動
    elBtnToggleTokenVis.addEventListener('click', () => {
      const isPassword = elInputGistToken.type === 'password';
      elInputGistToken.type = isPassword ? 'text' : 'password';
      elBtnToggleTokenVis.textContent = isPassword ? '隱藏' : '顯示';
    });

    elToggleAutoSync.addEventListener('change', () => {
      CloudSyncAdapter.saveConfig({ autoSync: elToggleAutoSync.checked });
      showToast(elToggleAutoSync.checked ? '已啟用變更後自動背景同步' : '已切換為手動同步');
    });

    elBtnSyncSave.addEventListener('click', async () => {
      const token = elInputGistToken.value.trim();
      const gistId = elInputGistId.value.trim();
      if (!token) {
        showToast('請先輸入具備 gist 權限的 GitHub Token');
        elInputGistToken.focus();
        return;
      }

      CloudSyncAdapter.saveConfig({
        token,
        gistId,
        autoSync: elToggleAutoSync.checked
      });

      const res = await CloudSyncAdapter.syncNow({ mode: 'auto', silent: false });
      if (res.reason) showToast(res.reason);
      populateSyncFormFromConfig();
    });

    elBtnSyncPull.addEventListener('click', async () => {
      if (!confirm('確定要從雲端 Secret Gist 還原設定並覆蓋目前本機狀態嗎？')) return;
      selectedCellKey = null;
      const res = await CloudSyncAdapter.syncNow({ mode: 'force-pull', silent: false });
      if (res.reason) showToast(res.reason);
    });

    elBtnSyncPush.addEventListener('click', async () => {
      const res = await CloudSyncAdapter.syncNow({ mode: 'force-push', silent: false });
      if (res.reason) showToast(res.reason);
      populateSyncFormFromConfig();
    });

    elBtnSyncClear.addEventListener('click', () => {
      if (!confirm('確定要清除此裝置的 GitHub Token 與同步綁定嗎？（不會刪除 GitHub 上的私人 Gist）')) {
        return;
      }
      CloudSyncAdapter.clearConfig();
      populateSyncFormFromConfig();
      showToast('已清除本機雲端同步設定');
    });

    // 提案 B+C 融合版：側欄收合切換、聚合彈窗與底部懸浮 Dock 互動
    elBtnToggleRail?.addEventListener('click', () => {
      closePopover();
      inputModule.dispatchAction('TOGGLE_FOCUS_MODE');
    });

    elBtnLargeTones?.addEventListener('click', () => {
      inputModule.dispatchAction('TOGGLE_LARGE_CHORD_TONES');
    });

    elBtnRailCirclePop?.addEventListener('click', () => openPopover('chord'));
    elBtnRailFilter?.addEventListener('click', () => openPopover('filter'));
    elBtnRailMetroMore?.addEventListener('click', () => openPopover('metro'));
    elBtnRailSettings?.addEventListener('click', () => {
      closePopover();
      stopAutoplay(true);
      inputModule.dispatchAction('SET_ACTIVE_TAB', 'view-settings');
    });

    elBtnDockChord?.addEventListener('click', () => openPopover('chord'));
    elBtnDockFilter?.addEventListener('click', () => openPopover('filter'));
    elBtnDockMetro?.addEventListener('click', () => openPopover('metro'));
    elBtnDockVoicing?.addEventListener('click', () => {
      inputModule.dispatchAction('TOGGLE_VOICING_DRAWER');
    });
    elBtnDockTimer?.addEventListener('click', () => {
      inputModule.dispatchAction('TOGGLE_TIMER_DRAWER');
    });
    elBtnDockSettings?.addEventListener('click', () => {
      closePopover();
      stopAutoplay(true);
      inputModule.dispatchAction('SET_ACTIVE_TAB', 'view-settings');
    });

    popCloseButtons.forEach((btn) => {
      btn.addEventListener('click', closePopover);
    });
    elPopoverOverlay?.addEventListener('click', (e) => {
      if (e.target === elPopoverOverlay) closePopover();
    });

    [elRailNetworkStatus, elHudNetworkStatus].forEach((el) => {
      el?.addEventListener('click', () => {
        showToast(getDetailedNetworkStatusText());
      });
    });

    // 進階互動節拍器事件（彈窗、左側工作欄、收合態大型節拍燈三處共用）
    const handleToggleMetronome = () => {
      const playing = MetronomeEngine.toggle();
      updateMetronomePlayUi(playing);
    };

    elBtnMetroPlay?.addEventListener('click', handleToggleMetronome);
    elBtnRailMetroPlay?.addEventListener('click', handleToggleMetronome);
    elBtnHudMetroPlay?.addEventListener('click', handleToggleMetronome);

    metroBpmButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        inputModule.dispatchAction('NUDGE_METRO_BPM', Number(btn.dataset.bpmDelta));
      });
    });

    elBtnMetroTap?.addEventListener('click', () => {
      const detected = MetronomeEngine.tapTempo();
      if (detected !== null) {
        inputModule.dispatchAction('SET_METRO_BPM', detected);
        showToast(`TAP 測速：${detected} BPM`);
      }
    });

    metroSigButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        inputModule.dispatchAction('SET_METRO_TIMESIG', btn.dataset.timesig);
      });
    });

    metroSubdivButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        inputModule.dispatchAction('SET_METRO_SUBDIV', btn.dataset.subdiv);
      });
    });

    metroSyncButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        inputModule.dispatchAction('SET_METRO_SYNC', btn.dataset.sync);
      });
    });

    // 註冊 M-VAVE Chocolate Plus（固定 Bank 1 + 長按 C/D 鍵 0.6 秒雙向切換 Layer 1 / 2 / 3）與實體鍵盤控制模組
    inputModule.registerCustomInput('m-vave-chocolate-plus', ({ dispatchAction, getState }) => {
      const STRING_SET_CYCLE = ['all', '1-2-3', '2-3-4', '3-4-5', '4-5-6'];
      const LONG_PRESS_MS = 600;

      const LAYER_META = {
        1: { shortLabel: '踏板：L1', toastLabel: '踏板切換 ▶ Layer 1（主練習層）' },
        2: { shortLabel: '踏板：L2 (空)', toastLabel: '踏板切換 ▶ Layer 2（預留空層）' },
        3: { shortLabel: '踏板：L3 (空)', toastLabel: '踏板切換 ▶ Layer 3（預留空層）' }
      };

      const pedalSinkInputs = Array.from(document.querySelectorAll('.pedal-capture-input'));
      const pedalLayerButtons = Array.from(document.querySelectorAll('.btn-pedal-layer-badge'));

      let pedalLayer = 1; // 1 | 2 | 3
      let lastHandledKeydownEvent = null;
      let lastHandledKeyupEvent = null;
      let lastKeydownHandledAt = 0;

      // Switch C（ArrowLeft）與 Switch D（ArrowRight）各自獨立的短按／長按 600ms 狀態
      const createPressSlot = () => ({
        pressed: false,
        longPressTriggered: false,
        timer: null
      });
      const pressSlots = {
        left: createPressSlot(),
        right: createPressSlot()
      };

      const isEditableElement = (target) => {
        if (!target || !(target instanceof Element)) return false;
        if (target.classList.contains('pedal-capture-input')) return false;
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
        return Boolean(target.isContentEditable || target.closest('[contenteditable="true"]'));
      };

      const clearAllPedalSinks = () => {
        pedalSinkInputs.forEach((input) => {
          if (input.value) input.value = '';
        });
      };

      const clearPressSlot = (slot) => {
        if (slot.timer) {
          clearTimeout(slot.timer);
          slot.timer = null;
        }
        slot.pressed = false;
        slot.longPressTriggered = false;
      };

      const resetLongPressStates = () => {
        clearPressSlot(pressSlots.left);
        clearPressSlot(pressSlots.right);
      };

      const updatePedalLayerUi = () => {
        const meta = LAYER_META[pedalLayer] || LAYER_META[1];
        pedalLayerButtons.forEach((btn) => {
          btn.classList.remove('is-layer-1', 'is-layer-2', 'is-layer-3');
          btn.classList.add(`is-layer-${pedalLayer}`);
          btn.setAttribute('aria-label', `${meta.shortLabel}（點擊或長按踩釘 C／D 0.6 秒切換）`);
          const labelEl = btn.querySelector('.pedal-layer-text');
          if (labelEl) {
            labelEl.textContent = meta.shortLabel;
          } else {
            btn.textContent = meta.shortLabel;
          }
        });
      };

      const cyclePedalLayer = (delta = 1) => {
        pedalLayer = ((pedalLayer - 1 + delta + 3) % 3) + 1;
        updatePedalLayerUi();
        const dirIcon = delta < 0 ? '◀' : '▶';
        const layerDesc =
          pedalLayer === 1 ? 'Layer 1（主練習層）' : `Layer ${pedalLayer}（預留空層）`;
        showToast(`踏板切換 ${dirIcon} ${layerDesc}`);
      };

      const ensureKeyboardFocus = () => {
        if (elTimerModal && !elTimerModal.hidden) return;
        if (isEditableElement(document.activeElement)) return;
        if (
          document.activeElement &&
          document.activeElement.classList &&
          document.activeElement.classList.contains('pedal-capture-input')
        ) {
          return;
        }
        if (!document.body || typeof document.body.focus !== 'function') return;
        try {
          document.body.focus({ preventScroll: true });
        } catch (_err) {
          document.body.focus();
        }
      };

      const closeLegacyRootPopoverIfAny = () => {
        const legacyPop = document.getElementById('root-popover');
        if (legacyPop && !legacyPop.hidden) {
          legacyPop.hidden = true;
          return true;
        }
        return false;
      };

      const getCurrentRootName = () => {
        const s = getState();
        return MusicTheory.buildTriad(s.chord.rootPc, s.chord.triadType, s.display.accidentalPref)
          .rootName;
      };

      const formatVoicingLoopToast = () => {
        const ctx = getPracticeContext(getState());
        if (!ctx.activeVoicing || ctx.sequence.length === 0) {
          return '踏板 L1：目前條件無完整把位';
        }
        const fretsText = ctx.activeVoicing.notes.map((n) => n.fret).join('-');
        return `踏板 L1：把位行進 ${ctx.safeStep + 1}/${ctx.sequence.length} · ${ctx.activeVoicing.inversion.nameZh} (${ctx.activeVoicing.stringSetId}弦 · ${fretsText}格)`;
      };

      // === Layer 1 主練習層動作 ===
      const actionToggleMetronome = () => {
        const playing = MetronomeEngine.toggle();
        updateMetronomePlayUi(playing);
        showToast(playing ? '踏板 L1：節拍器開始' : '踏板 L1：節拍器停止');
      };

      const actionStepCircle = (step) => {
        selectedCellKey = null;
        resetCircleAutoProgress(MetronomeEngine.isPlaying());
        dispatchAction('STEP_CIRCLE_OF_FIFTHS', step);
        showToast(
          step < 0
            ? `踏板 L1：五度圈 ↺（主音 ${getCurrentRootName()}）`
            : `踏板 L1：五度圈 ↻（主音 ${getCurrentRootName()}）`
        );
      };

      const actionCycleStringSet = () => {
        const curSet = getState().filters.stringSet;
        const curIdx = STRING_SET_CYCLE.indexOf(curSet);
        const nextSet = STRING_SET_CYCLE[(curIdx + 1) % STRING_SET_CYCLE.length];
        selectedCellKey = null;
        dispatchAction('SET_STRING_SET', nextSet);
        const label = nextSet === 'all' ? '全部弦' : MusicTheory.STRING_SETS[nextSet].label;
        showToast(`踏板 L1：弦組 ${label}`);
      };

      const showEmptyLayerToast = () => {
        showToast(`踏板 L${pedalLayer}：此按鍵尚未設定功能`);
      };

      // Switch C（ArrowLeft）短按依目前層級執行
      const executeSwitchCShortPress = () => {
        if (pedalLayer === 1) {
          actionStepCircle(1);
        } else {
          showEmptyLayerToast();
        }
      };

      // Switch D（ArrowRight）短按依目前層級執行
      const executeSwitchDShortPress = () => {
        if (pedalLayer === 1) {
          actionCycleStringSet();
        } else {
          showEmptyLayerToast();
        }
      };

      const isArrowLeftEvent = (key, code, keyCode) =>
        key === 'ArrowLeft' ||
        key === 'Left' ||
        key === 'UIKeyInputLeftArrow' ||
        code === 'ArrowLeft' ||
        keyCode === 37;

      const isArrowRightEvent = (key, code, keyCode) =>
        key === 'ArrowRight' ||
        key === 'Right' ||
        key === 'UIKeyInputRightArrow' ||
        code === 'ArrowRight' ||
        keyCode === 39;

      const startLongPressSlot = (slot, layerDelta) => {
        if (slot.pressed) return;
        slot.pressed = true;
        slot.longPressTriggered = false;
        if (slot.timer) clearTimeout(slot.timer);
        slot.timer = setTimeout(() => {
          slot.timer = null;
          slot.longPressTriggered = true;
          cyclePedalLayer(layerDelta);
        }, LONG_PRESS_MS);
      };

      const executeShortcutCommand = ({ key, code, keyCode, repeat, rawEvent }) => {
        // 正規化不斷行空白 (\u00A0)、全形空白 (\u3000)、全形英數與標準注音鍵位（避免 Gboard／注音模式擋下按鍵）
        const ZHUYIN_TO_ASCII = {
          'ㄔ': 't',
          'ㄣ': 'p',
          'ㄏ': 'c'
        };
        let normKey = typeof key === 'string' ? key : '';
        if (normKey === '\u00a0' || normKey === '\u3000') {
          normKey = ' ';
        } else if (normKey.length === 1) {
          const cp = normKey.charCodeAt(0);
          if (cp >= 0xff01 && cp <= 0xff5e) {
            normKey = String.fromCharCode(cp - 0xfee0);
          } else if (ZHUYIN_TO_ASCII[normKey]) {
            normKey = ZHUYIN_TO_ASCII[normKey];
          }
        }

        const keyLower = normKey.toLowerCase();
        const safeCode = typeof code === 'string' ? code : '';
        const safeKeyCode = Number(keyCode) || 0;

        // 放寬 iPadOS / 藍牙 HID 鍵盤事件相容判斷（同步支援 e.code、e.key、UIKeyInput* 與 legacy keyCode）
        const isSpaceKey =
          safeCode === 'Space' ||
          normKey === ' ' ||
          normKey === 'Spacebar' ||
          safeKeyCode === 32 ||
          safeKeyCode === 160;
        const isArrowLeft = isArrowLeftEvent(key, safeCode, safeKeyCode);
        const isArrowRight = isArrowRightEvent(key, safeCode, safeKeyCode);
        const isArrowUp =
          key === 'ArrowUp' ||
          key === 'Up' ||
          key === 'UIKeyInputUpArrow' ||
          safeCode === 'ArrowUp' ||
          safeKeyCode === 38;
        const isArrowDown =
          key === 'ArrowDown' ||
          key === 'Down' ||
          key === 'UIKeyInputDownArrow' ||
          safeCode === 'ArrowDown' ||
          safeKeyCode === 40;

        const preventIfPossible = (stopProp = false) => {
          if (rawEvent && typeof rawEvent.preventDefault === 'function') {
            rawEvent.preventDefault();
          }
          if (stopProp && rawEvent && typeof rawEvent.stopPropagation === 'function') {
            rawEvent.stopPropagation();
          }
        };

        // === 固定 Bank 1 四鍵（依 pedalLayer 1 / 2 / 3 派發） ===
        // Switch A（Space）
        if (isSpaceKey) {
          preventIfPossible(true);
          if (repeat) return true;
          if (pedalLayer === 1) actionToggleMetronome();
          else showEmptyLayerToast();
          return true;
        }

        // Switch B（T / t）
        if (keyLower === 't' || safeCode === 'KeyT') {
          preventIfPossible();
          if (repeat) return true;
          if (pedalLayer === 1) actionStepCircle(-1);
          else showEmptyLayerToast();
          return true;
        }

        // Switch C（ArrowLeft）：短按於 keyup 執行；長按滿 600ms 逆向切換 Layer 1 → 3 → 2 → 1
        if (isArrowLeft) {
          preventIfPossible(true);
          if (repeat) return true;
          startLongPressSlot(pressSlots.left, -1);
          return true;
        }

        // Switch D（ArrowRight）：短按於 keyup 執行；長按滿 600ms 正向切換 Layer 1 → 2 → 3 → 1
        if (isArrowRight) {
          preventIfPossible(true);
          if (repeat) return true;
          startLongPressSlot(pressSlots.right, 1);
          return true;
        }

        // === 外接鍵盤輔助快捷鍵（不與 Bank 1 四鍵衝突） ===
        if (keyLower === 'p' || safeCode === 'KeyP') {
          preventIfPossible();
          if (repeat) return true;
          toggleAutoplay();
          return true;
        }

        if (keyLower === 'c' || safeCode === 'KeyC') {
          preventIfPossible();
          if (repeat) return true;
          toggleCircleAutoCycle();
          return true;
        }

        if (
          normKey === '-' ||
          normKey === '_' ||
          safeCode === 'Minus' ||
          safeCode === 'NumpadSubtract' ||
          normKey === '=' ||
          normKey === '+' ||
          safeCode === 'Equal' ||
          safeCode === 'NumpadAdd'
        ) {
          preventIfPossible();
          const isDec =
            normKey === '-' ||
            normKey === '_' ||
            safeCode === 'Minus' ||
            safeCode === 'NumpadSubtract';
          dispatchAction('NUDGE_METRO_BPM', isDec ? -5 : 5);
          showToast(`節拍器速度：${getState().metronome.bpm} BPM`);
          return true;
        }

        if (isArrowUp || isArrowDown) {
          preventIfPossible(true);
          const delta = isArrowUp ? 1 : -1;
          dispatchAction('NUDGE_METRO_BPM', delta);
          showToast(`節拍器速度：${getState().metronome.bpm} BPM`);
          return true;
        }

        return false;
      };

      const handleKeyDown = (e) => {
        // 同時監聽 window 與 document capture 階段時，避免同一事件重複處理兩次
        if (e === lastHandledKeydownEvent) return;
        lastHandledKeydownEvent = e;

        const keyCode = e.keyCode || e.which || 0;
        const code = typeof e.code === 'string' ? e.code : '';

        // 1. Escape 鍵最高優先權：關閉計時器彈窗 → 浮動面板 → 退出清爽放大模式
        if (
          e.key === 'Escape' ||
          e.key === 'Esc' ||
          e.key === 'UIKeyInputEscape' ||
          code === 'Escape' ||
          keyCode === 27
        ) {
          resetLongPressStates();
          if (elTimerModal && !elTimerModal.hidden) {
            closeTimerModal();
          } else if (closeLegacyRootPopoverIfAny()) {
            // 已關閉舊版根音浮層
          } else if (activePopoverName) {
            closePopover();
          } else if (getState().display.focusMode) {
            dispatchAction('TOGGLE_FOCUS_MODE', false);
            showToast('清爽放大模式：關閉');
          }
          return;
        }

        // 2. 防呆保護：系統組合鍵、輸入表單、或計時器編輯彈窗開啟時，一律暫停練琴快捷鍵
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (isEditableElement(e.target) || isEditableElement(document.activeElement)) return;
        if (elTimerModal && !elTimerModal.hidden) return;

        const matched = executeShortcutCommand({
          key: e.key,
          code,
          keyCode,
          repeat: Boolean(e.repeat),
          rawEvent: e
        });

        if (matched) {
          lastKeydownHandledAt = performance.now();
          clearAllPedalSinks();
          return;
        }

        // 3. 按鍵偵測診斷提示：未綁定按鍵立即顯示 key 與 code（若為 Unidentified 則交給 input 事件補接）
        if (!e.repeat && e.key !== 'Unidentified' && e.key !== 'Process') {
          showToast(`收到未綁定按鍵：key=${e.key}, code=${e.code}`);
        }
      };

      const handleKeyUp = (e) => {
        if (e === lastHandledKeyupEvent) return;
        lastHandledKeyupEvent = e;

        const keyCode = e.keyCode || e.which || 0;
        const code = typeof e.code === 'string' ? e.code : '';

        const isLeft = isArrowLeftEvent(e.key, code, keyCode);
        const isRight = isArrowRightEvent(e.key, code, keyCode);
        if (!isLeft && !isRight) return;

        const slot = isLeft ? pressSlots.left : pressSlots.right;
        if (!slot.pressed) return;

        e.preventDefault();
        e.stopPropagation();

        const wasLongPress = slot.longPressTriggered;
        clearPressSlot(slot);

        if (!wasLongPress) {
          if (elTimerModal && !elTimerModal.hidden) return;
          if (isEditableElement(e.target) || isEditableElement(document.activeElement)) return;
          if (isLeft) executeSwitchCShortPress();
          else executeSwitchDShortPress();
        }
      };

      // iPadOS 實體可見接收欄 input 備援：若 WebKit 未觸發標準 keydown 或送出 Unidentified，直接讀取輸入字元
      const handlePedalSinkInput = (e) => {
        const inputEl = e.currentTarget;
        if (!inputEl) return;
        const rawText = typeof e.data === 'string' && e.data.length > 0 ? e.data : inputEl.value;
        inputEl.value = '';
        if (!rawText) return;
        if (performance.now() - lastKeydownHandledAt < 80) return;

        const ch = rawText.slice(-1);
        const matched = executeShortcutCommand({
          key: ch,
          code: '',
          keyCode: ch.charCodeAt(0),
          repeat: false,
          rawEvent: null
        });
        if (!matched) {
          showToast(`收到未綁定輸入：char=${JSON.stringify(ch)}`);
        }
      };

      const handlePedalSinkFocus = (e) => {
        const inputEl = e.currentTarget;
        if (!inputEl) return;
        inputEl.value = '';
        if (!inputEl.dataset.defaultPlaceholder) {
          inputEl.dataset.defaultPlaceholder = inputEl.placeholder;
        }
        inputEl.placeholder =
          inputEl.id === 'pedal-key-sink-settings'
            ? '✅ 踏板接收中（請直接踩踏板測試）'
            : '✅ 踏板接收中';
        showToast(`已進入踏板接收狀態（目前 ${LAYER_META[pedalLayer].shortLabel}）`);
      };

      const handlePedalSinkBlur = (e) => {
        const inputEl = e.currentTarget;
        if (!inputEl) return;
        inputEl.value = '';
        if (inputEl.dataset.defaultPlaceholder) {
          inputEl.placeholder = inputEl.dataset.defaultPlaceholder;
        }
      };

      const handleVisibilityFocus = () => {
        if (document.visibilityState === 'visible') {
          ensureKeyboardFocus();
        } else {
          resetLongPressStates();
        }
      };

      const handleLayerBadgeClick = () => {
        cyclePedalLayer(1);
      };

      pedalLayerButtons.forEach((btn) => {
        btn.addEventListener('click', handleLayerBadgeClick);
      });

      pedalSinkInputs.forEach((inputEl) => {
        inputEl.addEventListener('input', handlePedalSinkInput);
        inputEl.addEventListener('focus', handlePedalSinkFocus);
        inputEl.addEventListener('blur', handlePedalSinkBlur);
      });

      // 同時於 window 與 document 的 capture 階段監聽 keydown 與 keyup，避免被 iPadOS 獨立 PWA 預設行為吞掉
      window.addEventListener('keydown', handleKeyDown, true);
      document.addEventListener('keydown', handleKeyDown, true);
      window.addEventListener('keyup', handleKeyUp, true);
      document.addEventListener('keyup', handleKeyUp, true);
      window.addEventListener('blur', resetLongPressStates);
      window.addEventListener('focus', ensureKeyboardFocus);
      window.addEventListener('pageshow', ensureKeyboardFocus);
      document.addEventListener('visibilitychange', handleVisibilityFocus);

      updatePedalLayerUi();

      return {
        ensureFocus: ensureKeyboardFocus,
        getLayer: () => pedalLayer,
        cycleLayer: cyclePedalLayer,
        destroy: () => {
          resetLongPressStates();
          pedalLayerButtons.forEach((btn) => {
            btn.removeEventListener('click', handleLayerBadgeClick);
          });
          pedalSinkInputs.forEach((inputEl) => {
            inputEl.removeEventListener('input', handlePedalSinkInput);
            inputEl.removeEventListener('focus', handlePedalSinkFocus);
            inputEl.removeEventListener('blur', handlePedalSinkBlur);
          });
          window.removeEventListener('keydown', handleKeyDown, true);
          document.removeEventListener('keydown', handleKeyDown, true);
          window.removeEventListener('keyup', handleKeyUp, true);
          document.removeEventListener('keyup', handleKeyUp, true);
          window.removeEventListener('blur', resetLongPressStates);
          window.removeEventListener('focus', ensureKeyboardFocus);
          window.removeEventListener('pageshow', ensureKeyboardFocus);
          document.removeEventListener('visibilitychange', handleVisibilityFocus);
        }
      };
    });

    elBtnCircleCcw?.addEventListener('click', () => {
      selectedCellKey = null;
      resetCircleAutoProgress(MetronomeEngine.isPlaying());
      inputModule.dispatchAction('STEP_CIRCLE_OF_FIFTHS', -1);
    });

    elBtnCircleCw?.addEventListener('click', () => {
      selectedCellKey = null;
      resetCircleAutoProgress(MetronomeEngine.isPlaying());
      inputModule.dispatchAction('STEP_CIRCLE_OF_FIFTHS', 1);
    });

    circleDirButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        resetCircleAutoProgress(MetronomeEngine.isPlaying());
        inputModule.dispatchAction('SET_CIRCLE_DIRECTION', btn.dataset.circleDir);
      });
    });

    circleTriggerButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        resetCircleAutoProgress(false);
        inputModule.dispatchAction('SET_CIRCLE_TRIGGER_MODE', btn.dataset.circleTrigger);
      });
    });

    elBtnCircleCyclesDec?.addEventListener('click', () => {
      resetCircleAutoProgress(MetronomeEngine.isPlaying());
      inputModule.dispatchAction('NUDGE_CIRCLE_CYCLES', -1);
    });

    elBtnCircleCyclesInc?.addEventListener('click', () => {
      resetCircleAutoProgress(MetronomeEngine.isPlaying());
      inputModule.dispatchAction('NUDGE_CIRCLE_CYCLES', 1);
    });

    elBtnCircleAutoToggle?.addEventListener('click', toggleCircleAutoCycle);

    typeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCellKey = null;
        inputModule.dispatchAction('SET_TRIAD_TYPE', btn.dataset.type);
      });
    });

    displayButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        inputModule.dispatchAction('SET_DISPLAY_MODE', btn.dataset.display);
      });
    });

    fretButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCellKey = null;
        inputModule.dispatchAction('SET_MAX_FRETS', Number(btn.dataset.frets));
      });
    });

    stringSetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCellKey = null;
        inputModule.dispatchAction('SET_STRING_SET', btn.dataset.stringset);
      });
    });

    inversionButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCellKey = null;
        inputModule.dispatchAction('SET_INVERSION', btn.dataset.inversion);
      });
    });

    rangePresetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCellKey = null;
        const preset = btn.dataset.rangePreset;
        const total = StateStore.getState().fretboard.maxFrets;
        if (preset === 'full') {
          inputModule.dispatchAction('SET_FRET_RANGE', { minFret: 0, maxFret: total });
        } else {
          const [minS, maxS] = preset.split('-');
          inputModule.dispatchAction('SET_FRET_RANGE', {
            minFret: Number(minS),
            maxFret: Number(maxS)
          });
        }
      });
    });

    elBtnMinDec.addEventListener('click', () => {
      selectedCellKey = null;
      inputModule.dispatchAction('NUDGE_MIN_FRET', -1);
    });

    elBtnMinInc.addEventListener('click', () => {
      selectedCellKey = null;
      inputModule.dispatchAction('NUDGE_MIN_FRET', 1);
    });

    elBtnMaxDec.addEventListener('click', () => {
      selectedCellKey = null;
      inputModule.dispatchAction('NUDGE_MAX_FRET', -1);
    });

    elBtnMaxInc.addEventListener('click', () => {
      selectedCellKey = null;
      inputModule.dispatchAction('NUDGE_MAX_FRET', 1);
    });

    directionButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCellKey = null;
        inputModule.dispatchAction('SET_VOICING_DIRECTION', btn.dataset.direction);
      });
    });

    viewStyleButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        inputModule.dispatchAction('SET_VOICING_VIEW_STYLE', btn.dataset.viewstyle);
      });
    });

    elBtnVoicingPrev.addEventListener('click', () => stepVoicing(-1));
    elBtnVoicingNext.addEventListener('click', () => stepVoicing(1));
    elBtnVoicingAutoplay.addEventListener('click', toggleAutoplay);

    elBtnToggleVoicingDrawer?.addEventListener('click', () => {
      inputModule.dispatchAction('TOGGLE_VOICING_DRAWER');
    });

    // Multi Timer 提案 3 底部快速展開列互動
    elBtnToggleTimerDrawer?.addEventListener('click', () => {
      inputModule.dispatchAction('TOGGLE_TIMER_DRAWER');
    });

    elBtnTimerSeqDrawer?.addEventListener('click', () => {
      MultiTimerEngine.toggleSequence();
    });

    elBtnTimerManageJump?.addEventListener('click', () => {
      stopAutoplay(true);
      if (StateStore.getState().display.focusMode) {
        inputModule.dispatchAction('TOGGLE_FOCUS_MODE', false);
      }
      inputModule.dispatchAction('SET_ACTIVE_TAB', 'view-timers');
    });

    // Multi Timer 提案 1 專屬課表分頁與彈窗互動
    elBtnTimerSeqPage?.addEventListener('click', () => {
      MultiTimerEngine.toggleSequence();
    });

    elBtnTimerResetAll?.addEventListener('click', () => {
      MultiTimerEngine.resetAll();
      showToast('已重設全部練習計時器');
    });

    elBtnTimerAdd?.addEventListener('click', () => {
      openTimerModal(null);
    });

    elBtnTimerModalClose?.addEventListener('click', closeTimerModal);
    elBtnTimerModalCancel?.addEventListener('click', closeTimerModal);

    elTimerModal?.addEventListener('click', (e) => {
      if (e.target === elTimerModal) {
        closeTimerModal();
      }
    });

    timerQuickDurButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = Number(btn.dataset.durSec) || 300;
        elInputTimerMin.value = String(Math.floor(sec / 60));
        elInputTimerSec.value = String(sec % 60);
      });
    });

    elTimerModalForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = String(elInputTimerName.value || '').trim();
      const mins = Math.max(0, Math.min(180, parseInt(elInputTimerMin.value, 10) || 0));
      const secs = Math.max(0, Math.min(59, parseInt(elInputTimerSec.value, 10) || 0));
      const durationSec = mins * 60 + secs;

      if (!name) {
        showToast('請輸入練習項目名稱');
        elInputTimerName.focus();
        return;
      }
      if (durationSec < 5) {
        showToast('計時長度至少需 5 秒以上');
        elInputTimerSec.focus();
        return;
      }

      const editId = elTimerEditId.value.trim();
      const capturePreset = Boolean(elToggleTimerCapturePreset.checked);
      const state = StateStore.getState();

      if (editId) {
        const existing = state.timers.items.find((t) => t.id === editId);
        // 若原本已有快照且勾選保留，則保留原快照；若原本無快照但勾選綁定，則擷取目前指板狀態
        const nextPreset = capturePreset
          ? existing?.preset || buildCurrentPresetSnapshot(state)
          : null;
        MultiTimerEngine.pauseTimer(editId, { silent: true });
        inputModule.dispatchAction('UPDATE_TIMER', {
          id: editId,
          name,
          durationSec,
          preset: nextPreset
        });
        showToast(`已更新「${name}」`);
      } else {
        const nextPreset = capturePreset ? buildCurrentPresetSnapshot(state) : null;
        inputModule.dispatchAction('ADD_TIMER', {
          name,
          durationSec,
          preset: nextPreset
        });
        showToast(`已新增「${name}」`);
      }

      closeTimerModal();
    });

    elNetworkStatus?.addEventListener('click', () => {
      showToast(getDetailedNetworkStatusText());
    });

    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.target !== 'view-fretboard') stopAutoplay(true);
        inputModule.dispatchAction('SET_ACTIVE_TAB', btn.dataset.target);
      });
    });

    elSelectAccidental.addEventListener('change', () => {
      inputModule.dispatchAction('SET_ACCIDENTAL_PREF', elSelectAccidental.value);
      showToast('已更新升降記號顯示偏好');
    });

    elSelectAutoplayMs.addEventListener('change', () => {
      const wasPlaying = Boolean(autoplayTimer);
      stopAutoplay(true);
      inputModule.dispatchAction('SET_AUTOPLAY_MS', Number(elSelectAutoplayMs.value));
      if (wasPlaying) toggleAutoplay();
      showToast('已更新自動步進間隔');
    });

    elBtnExportHeader?.addEventListener('click', exportAppStateJson);
    elBtnExportPanel?.addEventListener('click', exportAppStateJson);

    elInputImport.addEventListener('change', (e) => {
      importAppStateJson(e.target.files?.[0]);
    });

    elBtnReset.addEventListener('click', () => {
      if (!confirm('確定要將和弦、篩選、節拍器與計時器課表重設為預設值嗎？')) {
        return;
      }
      MetronomeEngine.stop();
      MultiTimerEngine.stopAllSilent();
      stopAutoplay(true);
      selectedCellKey = null;
      StateStore.reset();
      showToast('已重設為預設值');
    });
  }

  window.TriadTrainer = {
    MusicTheory,
    CircleOfFifthsRenderer,
    FretboardRenderer,
    WakeLockManager,
    MetronomeEngine,
    MultiTimerEngine,
    StateStore,
    StoragePersistence,
    inputModule,
    CloudSyncAdapter
  };

  function init() {
    buildRootSelectorButtons();
    const initialState = StateStore.load();
    CloudSyncAdapter.loadConfig();
    CloudSyncAdapter.subscribeStatus(renderSyncUi);
    MetronomeEngine.onVisualBeat(highlightVisualBeatPad);
    MetronomeEngine.onPlayStateChange(updateMetronomePlayUi);
    MetronomeEngine.onInterrupt((msg) => {
      if (msg) showToast(msg);
    });

    MultiTimerEngine.subscribeTick(updateTimerLiveDisplays);
    MultiTimerEngine.subscribeEvent((evt) => {
      if (!evt) return;
      if (evt.type === 'empty') {
        showToast('尚未建立練習計時器，請先新增項目');
      } else if (evt.type === 'completed' && evt.item) {
        showToast(`🎉 練習完成：${evt.item.name}`);
      } else if (evt.type === 'sequence-start' && evt.item) {
        if (evt.item.preset) {
          selectedCellKey = null;
          inputModule.dispatchAction('APPLY_TIMER_PRESET', {
            preset: evt.item.preset,
            switchToFretboard: false
          });
        }
        showToast(`▶ 開始循序連播：${evt.item.name}`);
      } else if (evt.type === 'sequence-next' && evt.item) {
        if (evt.item.preset) {
          selectedCellKey = null;
          inputModule.dispatchAction('APPLY_TIMER_PRESET', {
            preset: evt.item.preset,
            switchToFretboard: false
          });
        }
        showToast(`⏭ 自動切換下一組：${evt.item.name}`);
      } else if (evt.type === 'sequence-finished') {
        showToast('🏆 全部循序練習課表已完成！');
      }
    });

    StateStore.subscribe((nextState, changeMeta) => {
      renderApp(nextState);
      if (changeMeta && changeMeta.shouldSync) {
        CloudSyncAdapter.scheduleAutoPush();
      }
    });

    bindEvents();
    populateSyncFormFromConfig();
    updateNetworkStatus();
    renderApp(initialState);
    registerServiceWorker();
    initStoragePersistence();

    // iPadOS 獨立 PWA 啟動時主動取得頁面鍵盤焦點，讓藍牙腳踏板無需先點擊螢幕即可送入按鍵
    if (document.body && typeof document.body.focus === 'function') {
      try {
        document.body.focus({ preventScroll: true });
      } catch (_err) {
        document.body.focus();
      }
    }

    // 啟動時若已設定 Token 且在線，背景靜默執行雙向同步
    const syncStatus = CloudSyncAdapter.getStatus();
    if (syncStatus.configured && syncStatus.autoSync && navigator.onLine) {
      CloudSyncAdapter.syncNow({ mode: 'auto', silent: true }).then((res) => {
        if (res.ok && res.action === 'pulled') {
          showToast('已自動從雲端同步最新設定');
        }
      });
    }
  }

  init();
})();
