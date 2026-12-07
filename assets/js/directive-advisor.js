/**
 * TỆP: assets/js/directive-advisor.js
 * CHỨC NĂNG: Lõi phân tích công việc cấp dưới & gợi ý nhiệm vụ chỉ đạo 100% nội bộ (Client-side).
 *            - Phân tầng 3 lớp (Đôn đốc/Tháo gỡ, Thẩm định/Phê duyệt, Gom cụm mờ).
 *            - Đối chiếu toàn diện: Nhiệm vụ sẵn có của Chỉ huy (±15 ngày chống bẫy định kỳ),
 *              Chuỗi định kỳ (RECURRING), Ngày nghỉ lễ (HOLIDAYS), Mật độ việc theo ngày,
 *              và Danh mục Sản phẩm KPI 7 cột.
 *            - Lưu trạng thái gợi ý đã ẩn trong localStorage và hỗ trợ huy hiệu Cha-Con [REF:...].
 */

const DirectiveAdvisor = {
  // =========================================================================
  // 1. TỪ ĐIỂN MẶC ĐỊNH (Tự động hợp nhất với sheet TuDienChiDao nếu có)
  // =========================================================================
  DEFAULT_SYNONYMS: {
    'tgsx': 'tang gia san xuat',
    'tgsx-cn': 'tang gia san xuat chan nuoi',
    'hckt': 'hau can ky thuat',
    'hc-kt': 'hau can ky thuat',
    'attp': 'an toan thuc pham',
    'vsattp': 've sinh an toan thuc pham',
    'vs-attp': 've sinh an toan thuc pham',
    'vkttkt': 'vu khi trang bi ky thuat',
    'vktbkt': 'vu khi trang bi ky thuat',
    'tbkt': 'trang bi ky thuat',
    'pccc': 'phong chay chua chay',
    'bql': 'ban quan ly',
    'bch': 'ban chi huy',
    'kh': 'ke hoach',
    'bc': 'bao cao',
    'kt': 'kiem tra',
    'gs': 'giam sat',
    'ql': 'quan ly',
    'bd': 'bao duong',
    'sc': 'sua chua',
    'cn': 'chan nuoi',
    'dt': 'doanh trai',
    'qx': 'quan xa',
    'qn': 'quan nhu',
    'qy': 'quan y',
    'xd': 'xang dau',
    'vt': 'van tai',
    'tt': 'thong tin',
    'ctd': 'cong tac dang',
    'ctct': 'cong tac chinh tri',
    'hl': 'huan luyen',
    'sscd': 'san sang chien dau',
    'dbdv': 'du bi dong vien',
    'nha an': 'bep an nuoi duong',
    'nha bep': 'bep an nuoi duong',
    'thuc don': 'bep an nuoi duong thuc don',
    'an uong': 'bep an nuoi duong',
    'an toan dien': 'dien nuoc doanh trai an toan dien',
    'dien nuoc': 'dien nuoc doanh trai',
    'so sach': 'he thong so sach van kien',
    'cong van': 'he thong so sach van kien'
  },

  DEFAULT_STOP_WORDS: [
    'cac', 'cua', 'cho', 'va', 'voi', 'trong', 'tai', 'theo', 've', 'tu', 'den',
    'de', 'nham', 'tren', 'duoi', 'la', 'co', 'duoc', 'bi', 'phai', 'can', 'nay',
    'do', 'nhung', 'mot', 'nhieu', 'toan', 'bo', 'don', 'vi', 'cong', 'tac',
    'nhiem', 'vu', 'viec', 'thuc', 'hien', 'trien', 'khai', 'to', 'chuc', 'tien',
    'hanh', 'dam', 'bao', 'phuc', 'vu', 'hang', 'thang', 'tuan', 'ngay', 'nam',
    'quy', 'dinh', 'ky', 'thuong', 'xuyen', 'dot', 'xuat', 'ket', 'qua', 'noi',
    'dung', 'he', 'thong', 'duy', 'tri', 'chu', 'dong', 'kip', 'thoi', 'day', 'du',
    'chat', 'luong', 'hieu', 'qua', 'nghiem', 'tuc', 'dung', 'ke', 'hoach'
  ],

  DEFAULT_VERB_RULES: [
    {
      patterns: ['xay dung', 'lap ke hoach', 'lap phuong an', 'soan thao', 'du thao', 'de xuat', 'tham muu', 'du tru'],
      directivePrefix: 'Thẩm định, phê duyệt và chỉ đạo ban hành',
      defaultProduct: 'Kế hoạch / Phương án đã phê duyệt',
      complexity: 'Quan trọng, có tính tổng hợp và chỉ đạo chung'
    },
    {
      patterns: ['tong hop', 'bao cao', 'thong ke', 'ra soat', 'kiem ke', 'hach toan', 'quyet toan'],
      directivePrefix: 'Kiểm tra, rà soát và duyệt ký',
      defaultProduct: 'Báo cáo tổng hợp đã duyệt ký',
      complexity: 'Kiểm tra, thẩm định số liệu và ký ban hành'
    },
    {
      patterns: ['chuan bi giao an', 'giao an', 'thao truong', 'huan luyen', 'hoi thao', 'dien tap'],
      directivePrefix: 'Kiểm tra công tác chuẩn bị và phê duyệt',
      defaultProduct: 'Giáo án / Kế hoạch đã phê duyệt',
      complexity: 'Chỉ đạo, kiểm tra chất lượng huấn luyện'
    },
    {
      patterns: ['thuc don', 'nuoi duong', 'bep an'],
      directivePrefix: 'Kiểm tra, duyệt và chỉ đạo thực hiện',
      defaultProduct: 'Thực đơn / Biên bản kiểm tra đã duyệt',
      complexity: 'Chỉ đạo bảo đảm đời sống bộ đội'
    }
  ],

  DEFAULT_KPI_RULES: [
    {
      patterns: ['bep an', 'nha an', 'nha bep', 'thuc don', 'attp', 'an uong', 'nuoi duong', 'quan nhu'],
      productName: 'Biên bản kiểm tra, chỉ đạo công tác nuôi dưỡng',
      submitLevel: 'Chỉ huy Trung đoàn / Chủ nhiệm HC-KT',
      complexityScope: 'Thường xuyên, phạm vi các bếp ăn đơn vị',
      baseScore: 100,
      coeff: 1
    },
    {
      patterns: ['tang gia', 'tgsx', 'chan nuoi', 'vuon', 'chuong trai'],
      productName: 'Báo cáo kết quả kiểm tra, chỉ đạo TGSX-CN',
      submitLevel: 'Đảng ủy / Chỉ huy Trung đoàn',
      complexityScope: 'Thường xuyên, phạm vi toàn đơn vị',
      baseScore: 110,
      coeff: 1.1
    },
    {
      patterns: ['dien nuoc', 'doanh trai', 'an toan dien', 'pccc', 'sua chua', 'xay dung co ban'],
      productName: 'Biên bản kiểm tra, chỉ đạo công tác doanh trại',
      submitLevel: 'Chủ nhiệm HC-KT / Chỉ huy đơn vị',
      complexityScope: 'Quan trọng, bảo đảm an toàn cơ sở vật chất',
      baseScore: 110,
      coeff: 1.1
    },
    {
      patterns: ['vu khi', 'trang bi', 'ky thuat', 'bao quan', 'bao duong', 'kho', 'xe may', 'xang dau'],
      productName: 'Biên bản kiểm tra, chỉ đạo bảo đảm kỹ thuật',
      submitLevel: 'Chỉ huy Trung đoàn / Phòng Kỹ thuật',
      complexityScope: 'Chuyên môn cao, bảo đảm an toàn tuyệt đối',
      baseScore: 120,
      coeff: 1.2
    },
    {
      patterns: ['ke hoach', 'phuong an', 'van kien', 'so sach', 'cong van', 'sang kien', 'cai tien'],
      productName: 'Văn kiện / Kế hoạch đã thẩm định, phê duyệt',
      submitLevel: 'Đảng ủy / Chỉ huy Trung đoàn',
      complexityScope: 'Có tính phức tạp, phạm vi tác động toàn đơn vị',
      baseScore: 120,
      coeff: 1.2
    },
    {
      patterns: ['huan luyen', 'giao an', 'thao truong', 'hoi thao', 'the duc', 'vo'],
      productName: 'Kết quả kiểm tra, chỉ đạo huấn luyện - hội thao',
      submitLevel: 'Chỉ huy Trung đoàn',
      complexityScope: 'Trọng tâm, nâng cao chất lượng huấn luyện',
      baseScore: 120,
      coeff: 1.2
    }
  ],

  // =========================================================================
  // 2. HÀM TIỆN ÍCH NGÀY THÁNG, CHUỖI & NGÀY NGHỈ LỄ (HOLIDAYS)
  // =========================================================================
  _escapeRegex(str) {
    const endAnchor = String.fromCharCode(36);
    const special = '.*+?^' + endAnchor + '{}()|[]\\';
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str.charAt(i);
      out += (special.indexOf(ch) !== -1 ? '\\' + ch : ch);
    }
    return out;
  },

  _stripTrailingDateSuffix(title) {
    const rx = new RegExp('\\s*\\(\\d{2}\\/\\d{2}\\/\\d{4}\\)\\s*' + String.fromCharCode(36));
    return String(title || '').replace(rx, '').trim();
  },

  parseYmd(ymd) {
    if (!ymd) return null;
    const p = String(ymd).trim().split('-').map(Number);
    if (p.length !== 3 || isNaN(p[0])) return null;
    return new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
  },

  formatYmd(d) {
    if (!d || isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  },

  formatVnDate(ymd) {
    if (!ymd) return '—';
    const p = String(ymd).trim().split('-');
    return p.length === 3 ? (p[2] + '/' + p[1] + '/' + p[0]) : ymd;
  },

  addDays(ymd, delta) {
    const d = this.parseYmd(ymd);
    if (!d) return '';
    d.setDate(d.getDate() + Number(delta || 0));
    return this.formatYmd(d);
  },

  diffDays(ymdA, ymdB) {
    const a = this.parseYmd(ymdA);
    const b = this.parseYmd(ymdB);
    if (!a || !b) return null;
    return Math.round((a.getTime() - b.getTime()) / 86400000);
  },

  findHolidayOnDate(ymd, holidays) {
    if (!ymd || !Array.isArray(holidays)) return null;
    const md = ymd.slice(5);
    for (let i = 0; i < holidays.length; i++) {
      const h = holidays[i];
      if (!h || !h.Holiday_Date) continue;
      if (h.Is_Working_Day) continue;
      if (h.Holiday_Date === ymd) return h;
      if (h.Is_Annual_Recurring && String(h.Holiday_Date).slice(5) === md) return h;
    }
    return null;
  },

  shiftToPrevWorkday(ymd, holidays, minDate) {
    if (!ymd) return ymd;
    let cur = ymd;
    let guard = 0;
    while (guard < 10) {
      const hol = this.findHolidayOnDate(cur, holidays);
      if (!hol) break;
      const prev = this.addDays(cur, -1);
      if (minDate && prev < minDate) {
        return this.shiftToNextWorkday(ymd, holidays);
      }
      cur = prev;
      guard++;
    }
    return cur;
  },

  shiftToNextWorkday(ymd, holidays) {
    if (!ymd) return ymd;
    let cur = ymd;
    let guard = 0;
    while (guard < 10 && this.findHolidayOnDate(cur, holidays)) {
      cur = this.addDays(cur, 1);
      guard++;
    }
    return cur;
  },

  // =========================================================================
  // 3. CHUẨN HÓA TIẾNG VIỆT, TỪ ĐIỂN & THUẬT TOÁN SO KHỚP MỜ
  // =========================================================================
  normalizeVi(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s\-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  },

  buildMergedDictionary(customDict) {
    const synMap = Object.assign({}, this.DEFAULT_SYNONYMS);
    const stopSet = new Set(this.DEFAULT_STOP_WORDS);
    const verbRules = this.DEFAULT_VERB_RULES.slice();
    const kpiRules = this.DEFAULT_KPI_RULES.slice();

    if (customDict && typeof customDict === 'object') {
      if (Array.isArray(customDict.synonyms)) {
        customDict.synonyms.forEach(s => {
          const fromK = this.normalizeVi(s.from);
          const toV = this.normalizeVi(s.to);
          if (fromK && toV) synMap[fromK] = toV;
        });
      }
      if (Array.isArray(customDict.stopWords)) {
        customDict.stopWords.forEach(w => {
          const nw = this.normalizeVi(w);
          if (nw) nw.split(' ').forEach(tok => { if (tok) stopSet.add(tok); });
        });
      }
      if (Array.isArray(customDict.verbRules)) {
        const customVerbs = customDict.verbRules.map(v => ({
          patterns: String(v.pattern || '').split('|').map(x => this.normalizeVi(x)).filter(Boolean),
          directivePrefix: String(v.directivePrefix || '').trim(),
          defaultProduct: String(v.defaultProduct || '').trim(),
          complexity: 'Theo quy tắc từ điển chỉ đạo đơn vị'
        })).filter(v => v.patterns.length && v.directivePrefix);
        verbRules.unshift(...customVerbs);
      }
      if (Array.isArray(customDict.kpiRules)) {
        const customKpis = customDict.kpiRules.map(k => ({
          patterns: String(k.pattern || '').split('|').map(x => this.normalizeVi(x)).filter(Boolean),
          productName: String(k.productName || '').trim(),
          submitLevel: String(k.submitLevel || '').trim(),
          complexityScope: 'Thực hiện nhiệm vụ chỉ đạo theo kế hoạch',
          baseScore: 110,
          coeff: 1.1
        })).filter(k => k.patterns.length && k.productName);
        kpiRules.unshift(...customKpis);
      }
    }

    const endAnchor = String.fromCharCode(36);
    const synEntries = Object.keys(synMap)
      .sort((a, b) => b.length - a.length)
      .map(k => ({
        from: k,
        to: synMap[k],
        regex: new RegExp('(^|\\s)' + this._escapeRegex(k) + '(?=\\s|' + endAnchor + ')', 'g')
      }));

    return { synEntries, stopSet, verbRules, kpiRules };
  },

  applySynonyms(normText, dict) {
    let out = ' ' + normText + ' ';
    for (let i = 0; i < dict.synEntries.length; i++) {
      const e = dict.synEntries[i];
      if (out.indexOf(e.from) !== -1) {
        out = out.replace(e.regex, function(match, p1) {
          return p1 + e.to;
        });
      }
    }
    return out.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  },

  extractProfile(rawText, productText, dict) {
    const cleanMain = this._stripTrailingDateSuffix(rawText);
    const normTitle = this.applySynonyms(this.normalizeVi(cleanMain), dict);
    const normProd = this.applySynonyms(this.normalizeVi(productText || ''), dict);

    const allWords = normTitle.split(' ').filter(w => w.length >= 2);
    const coreWords = allWords.filter(w => !dict.stopSet.has(w));
    const tokens = coreWords.length >= 2 ? coreWords : allWords;
    const tokenSet = new Set(tokens);

    const bigrams = new Set();
    for (let i = 0; i < tokens.length - 1; i++) {
      bigrams.add(tokens[i] + ' ' + tokens[i + 1]);
    }

    return {
      cleanTitle: cleanMain,
      normTitle,
      normProd,
      tokens,
      tokenSet,
      bigrams
    };
  },

  /**
   * Tính độ tương đồng kết hợp:
   *  0.35 * Jaccard + 0.25 * Overlap + 0.30 * Bigram Dice + (tối đa 0.10 cộng cùng mảng/sản phẩm)
   */
  computeSimilarity(profA, profB, sameCategoryBonus) {
    if (!profA || !profB || profA.tokenSet.size === 0 || profB.tokenSet.size === 0) {
      return { score: 0, matchedKeywords: [] };
    }

    const matchedKeywords = [];
    profA.tokenSet.forEach(tok => {
      if (profB.tokenSet.has(tok)) matchedKeywords.push(tok);
    });

    const interCount = matchedKeywords.length;
    if (interCount === 0) {
      return { score: 0, matchedKeywords: [] };
    }

    const unionCount = profA.tokenSet.size + profB.tokenSet.size - interCount;
    const minCount = Math.min(profA.tokenSet.size, profB.tokenSet.size);

    const jaccard = unionCount > 0 ? interCount / unionCount : 0;
    const overlap = minCount > 0 ? interCount / minCount : 0;

    let bigramDice = 0;
    if (profA.bigrams.size > 0 && profB.bigrams.size > 0) {
      let biInter = 0;
      profA.bigrams.forEach(bg => {
        if (profB.bigrams.has(bg)) biInter++;
      });
      bigramDice = (2 * biInter) / (profA.bigrams.size + profB.bigrams.size);
    } else {
      bigramDice = jaccard;
    }

    let bonus = 0;
    if (sameCategoryBonus) bonus += 0.06;
    if (profA.normProd && profB.normProd && profA.normProd === profB.normProd) bonus += 0.04;

    const score = Math.min(1, 0.35 * jaccard + 0.25 * overlap + 0.30 * bigramDice + bonus);
    return {
      score: Number(score.toFixed(4)),
      matchedKeywords
    };
  },

  /**
   * Lọc bỏ tiền tố hành động thực thi ở đầu tiêu đề để ghép mượt với động từ chỉ đạo
   */
  stripLeadingExecutionVerb(title) {
    const clean = this._stripTrailingDateSuffix(title);
    const removablePrefixes = [
      /^xây dựng\s+/i, /^lập kế hoạch\s+/i, /^lập phương án\s+/i, /^soạn thảo\s+/i,
      /^dự thảo\s+/i, /^tổng hợp[, ]+báo cáo\s+/i, /^tổng hợp\s+/i, /^báo cáo\s+/i,
      /^thống kê\s+/i, /^rà soát\s+/i, /^đề xuất\s+/i, /^tham mưu\s+/i,
      /^chuẩn bị\s+/i, /^thực hiện\s+/i, /^triển khai\s+/i
    ];
    for (let i = 0; i < removablePrefixes.length; i++) {
      if (removablePrefixes[i].test(clean)) {
        const stripped = clean.replace(removablePrefixes[i], '').trim();
        if (stripped.length >= 6) {
          return stripped.charAt(0).toLowerCase() + stripped.slice(1);
        }
      }
    }
    return clean;
  },

  /**
   * Trích cụm chủ đề lõi cho một nhóm việc gom cụm Lớp 3 (tránh đặt tiêu đề quá chung chung)
   */
  buildClusterCoreTopic(clusterItems, dict) {
    const phraseScore = {};
    const displayMap = {};
    const trailPunctRx = new RegExp('[,;:\\-]+' + String.fromCharCode(36));

    clusterItems.forEach(item => {
      const clean = this._stripTrailingDateSuffix(item.task.Title);
      const rawWords = clean.split(/\s+/).filter(Boolean);
      const normWords = rawWords.map(w => this.normalizeVi(w));

      const seenInTask = new Set();
      for (let len = 3; len >= 2; len--) {
        for (let i = 0; i <= normWords.length - len; i++) {
          const sliceNorm = normWords.slice(i, i + len);
          if (sliceNorm.some(w => !w || w.length < 2)) continue;
          const meaningfulCount = sliceNorm.filter(w => !dict.stopSet.has(w)).length;
          if (meaningfulCount === 0) continue;

          const key = sliceNorm.join(' ');
          if (seenInTask.has(key)) continue;
          seenInTask.add(key);

          phraseScore[key] = (phraseScore[key] || 0) + (len === 3 ? 2.4 : 1.5);
          if (!displayMap[key]) {
            displayMap[key] = rawWords.slice(i, i + len).join(' ')
              .replace(/^[,;:\-]+/, '')
              .replace(trailPunctRx, '');
          }
        }
      }
    });

    const ranked = Object.keys(phraseScore)
      .filter(k => phraseScore[k] >= 2.5)
      .sort((a, b) => phraseScore[b] - phraseScore[a]);

    if (ranked.length > 0) {
      return displayMap[ranked[0]];
    }

    const prods = clusterItems.map(x => String(x.task.Product_Name || '').trim()).filter(Boolean);
    if (prods.length >= 2) {
      const uniqProd = Array.from(new Set(prods));
      if (uniqProd.length === 1) return uniqProd[0];
    }

    const shortest = clusterItems
      .map(x => this._stripTrailingDateSuffix(x.task.Title))
      .sort((a, b) => a.length - b.length)[0] || 'chuyên môn';

    return shortest.length > 65 ? shortest.slice(0, 62) + '...' : shortest;
  },

  /**
   * Ánh xạ thông số KPI chuẩn (7 cột) cho từng gợi ý dựa trên Từ điển + Lịch sử của Chỉ huy
   */
  suggestKpiMetadata(layer, sourceTasks, normCombinedText, dict, kpiPresets, verbMatch) {
    const presets = kpiPresets || {};
    const defaultSubmitLevel = (presets.submitLevels && presets.submitLevels[0]) || 'Đảng ủy / Chỉ huy đơn vị';

    let productName = '';
    let submitLevel = defaultSubmitLevel;
    let complexityScope = '';
    let taskBaseScore = 100;
    let conversionCoeff = 1;

    for (let i = 0; i < dict.kpiRules.length; i++) {
      const rule = dict.kpiRules[i];
      const matched = rule.patterns.some(pat => normCombinedText.indexOf(pat) !== -1);
      if (matched) {
        productName = rule.productName || productName;
        if (rule.submitLevel) submitLevel = rule.submitLevel;
        complexityScope = rule.complexityScope || complexityScope;
        taskBaseScore = rule.baseScore || taskBaseScore;
        conversionCoeff = rule.coeff || conversionCoeff;
        break;
      }
    }

    if (layer === 1) {
      if (!productName) productName = 'Biên bản kiểm tra, đôn đốc tiến độ';
      if (!complexityScope) complexityScope = 'Khẩn trương, trực tiếp đôn đốc và tháo gỡ vướng mắc';
      taskBaseScore = Math.max(taskBaseScore, 110);
      conversionCoeff = Math.max(conversionCoeff, 1.1);
    } else if (layer === 2) {
      if (verbMatch && verbMatch.defaultProduct) productName = verbMatch.defaultProduct;
      if (!productName) productName = 'Văn bản / Kế hoạch đã thẩm định, phê duyệt';
      if (!complexityScope) complexityScope = (verbMatch && verbMatch.complexity) || 'Thẩm định, phê duyệt và chỉ đạo ban hành';
      taskBaseScore = Math.max(taskBaseScore, 120);
      conversionCoeff = Math.max(conversionCoeff, 1.2);
    } else {
      if (!productName) {
        const subProd = sourceTasks.map(t => t.Product_Name).find(Boolean);
        productName = subProd ? ('Kết quả chỉ đạo, kiểm tra (' + subProd + ')') : 'Kết quả chỉ đạo, điều hành và kiểm tra';
      }
      if (!complexityScope) {
        complexityScope = sourceTasks.length > 1
          ? ('Tổng hợp chỉ đạo ' + sourceTasks.length + ' đầu việc của cấp dưới')
          : 'Theo dõi, kiểm tra và chỉ đạo thực hiện';
      }
      if (sourceTasks.length >= 3) {
        taskBaseScore = Math.max(taskBaseScore, 120);
        conversionCoeff = Math.max(conversionCoeff, 1.2);
      }
    }

    const hasPeriodicSource = sourceTasks.some(t => Boolean(t.Recurring_ID) || t.Task_Nature === 'PERIODIC');
    const progressPlanText = hasPeriodicSource
      ? (sourceTasks.map(t => t.Progress_Plan_Text).find(Boolean) || 'Định kỳ')
      : (layer === 1 ? 'Khẩn / Xử lý ngay' : 'Theo tiến độ kế hoạch');

    return {
      submitLevel,
      complexityScope,
      productName,
      planQuantity: 1,
      progressPlanText,
      taskBaseScore,
      conversionCoeff,
      suggestedNature: layer === 1 ? 'ADHOC' : (hasPeriodicSource ? 'PERIODIC' : 'REGULAR'),
      hasPeriodicSource
    };
  },

  // =========================================================================
  // 4. ĐỐI CHIẾU TRÙNG LẶP TOÀN DIỆN (NHIỆM VỤ CHỈ HUY + CHUỖI ĐỊNH KỲ + LỊCH)
  // =========================================================================
  parseRefIds(notesStr) {
    if (!notesStr) return [];
    const matches = String(notesStr).match(/\[REF:([^\]]+)\]/gi);
    if (!matches) return [];
    const ids = [];
    matches.forEach(tag => {
      const inner = tag.slice(5, -1);
      inner.split(/[,;\s]+/).forEach(id => {
        const clean = id.trim();
        if (clean && ids.indexOf(clean) === -1) ids.push(clean);
      });
    });
    return ids;
  },

  analyzeCrossReferences(sug, preparedCommanderTasks, preparedCommanderRecs, holidays, commanderLoadByDate, dict) {
    const sugProf = this.extractProfile(sug.title, sug.productName, dict);
    const refIdSet = new Set(sug.refIds || []);

    let duplicateInfo = {
      isDuplicate: false,
      matchType: '',
      scorePct: 0,
      matchedTask: null,
      matchedRecurring: null,
      matchedKeywords: [],
      reason: ''
    };

    // VÒNG 1: Khớp cứng theo mã [REF:ID] trong Ghi chú của nhiệm vụ chỉ huy
    for (let i = 0; i < preparedCommanderTasks.length; i++) {
      const ct = preparedCommanderTasks[i];
      const hitRefs = ct.refIds.filter(rid => refIdSet.has(rid));
      if (hitRefs.length > 0) {
        const isClosed = ct.task.Status === 'COMPLETED';
        const dayGap = this.diffDays(sug.dueDate, ct.task.Due_Date);
        if (!isClosed || (dayGap !== null && Math.abs(dayGap) <= 15)) {
          duplicateInfo = {
            isDuplicate: true,
            matchType: 'REF',
            scorePct: 100,
            matchedTask: ct.task,
            matchedRecurring: null,
            matchedKeywords: hitRefs,
            reason: 'Đã liên kết sẵn mã ' + hitRefs.join(', ') + ' trong nhiệm vụ "' + ct.task.Title + '"'
          };
          break;
        }
      }
    }

    // VÒNG 2: So khớp mờ ngữ nghĩa (>= 52%) với nhiệm vụ của Chỉ huy (chống bẫy định kỳ ±15 ngày)
    if (!duplicateInfo.isDuplicate) {
      let bestScore = 0;
      let bestMatch = null;
      let bestKeywords = [];

      for (let i = 0; i < preparedCommanderTasks.length; i++) {
        const ct = preparedCommanderTasks[i];
        const isOpen = ct.task.Status !== 'COMPLETED';
        const dayGap = this.diffDays(sug.dueDate, ct.task.Due_Date);

        if (!isOpen && (dayGap === null || Math.abs(dayGap) > 15)) {
          continue;
        }

        const sim = this.computeSimilarity(sugProf, ct.profile, Boolean(sug.groupId && sug.groupId === ct.task.Group_ID));
        if (sim.score > bestScore) {
          bestScore = sim.score;
          bestMatch = ct.task;
          bestKeywords = sim.matchedKeywords;
        }
      }

      if (bestMatch && bestScore >= 0.52) {
        const pct = Math.round(bestScore * 100);
        duplicateInfo = {
          isDuplicate: true,
          matchType: 'FUZZY',
          scorePct: pct,
          matchedTask: bestMatch,
          matchedRecurring: null,
          matchedKeywords: bestKeywords,
          reason: 'Trùng ~' + pct + '% với: "' + bestMatch.Title + '" (Hạn: ' + this.formatVnDate(bestMatch.Due_Date) + ')'
        };
      }
    }

    // VÒNG 3: Đối chiếu với Chuỗi nhiệm vụ định kỳ (RECURRING) đang chạy của Chỉ huy
    if (!duplicateInfo.isDuplicate && preparedCommanderRecs.length > 0) {
      let bestRecScore = 0;
      let bestRec = null;
      let bestRecKw = [];

      for (let i = 0; i < preparedCommanderRecs.length; i++) {
        const cr = preparedCommanderRecs[i];
        const sim = this.computeSimilarity(sugProf, cr.profile, false);
        if (sim.score > bestRecScore) {
          bestRecScore = sim.score;
          bestRec = cr.rec;
          bestRecKw = sim.matchedKeywords;
        }
      }

      if (bestRec && bestRecScore >= 0.56) {
        const pct = Math.round(bestRecScore * 100);
        duplicateInfo = {
          isDuplicate: true,
          matchType: 'RECURRING',
          scorePct: pct,
          matchedTask: null,
          matchedRecurring: bestRec,
          matchedKeywords: bestRecKw,
          reason: 'Trùng ~' + pct + '% với chuỗi định kỳ ' + bestRec.Recurring_ID + ': "' + bestRec.Template_Title + '"'
        };
      }
    }

    // VÒNG 4: Kiểm tra Ngày nghỉ lễ (HOLIDAYS) & Mật độ công việc cùng ngày của Chỉ huy
    const holidayHit = this.findHolidayOnDate(sug.dueDate, holidays);
    const sameDayCount = commanderLoadByDate[sug.dueDate] || 0;

    return {
      duplicateInfo,
      scheduleCheck: {
        holidayHit: holidayHit,
        sameDayCount: sameDayCount,
        isBusyDay: sameDayCount >= 3
      }
    };
  },

  // =========================================================================
  // 5. LƯU TRẠNG THÁI GỢI Ý ĐÃ ẨN / BỎ QUA (LOCALSTORAGE)
  // =========================================================================
  _getDismissStorageKey(userId) {
    return 'QLCV_DIRECTIVE_DISMISSED_' + (userId || 'ME');
  },

  getDismissedSet(userId) {
    try {
      const raw = localStorage.getItem(this._getDismissStorageKey(userId));
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) {
      return new Set();
    }
  },

  saveDismissedSet(userId, setObj) {
    try {
      localStorage.setItem(this._getDismissStorageKey(userId), JSON.stringify(Array.from(setObj)));
    } catch (e) {}
  },

  dismissSuggestion(userId, sugKey) {
    const s = this.getDismissedSet(userId);
    s.add(sugKey);
    this.saveDismissedSet(userId, s);
    return s.size;
  },

  restoreAllDismissed(userId) {
    try {
      localStorage.removeItem(this._getDismissStorageKey(userId));
    } catch (e) {}
  },

  // =========================================================================
  // 6. BỘ PHÂN TÍCH CHÍNH 3 LỚP (GENERATE SUGGESTIONS)
  // =========================================================================
  generateSuggestions(context, options) {
    if (!context) return { suggestions: [], stats: {}, dismissedHiddenCount: 0 };

    const opts = options || {};
    const today = context.serverDate || this.formatYmd(new Date());
    const commander = context.commander || {};
    const myId = commander.User_ID || '';
    const holidays = context.holidays || [];
    const kpiPresets = context.kpiCatalogPresets || {};
    const dict = this.buildMergedDictionary(context.dictionary);

    const filterSubId = opts.subordinateId || 'ALL';
    const filterGroupId = opts.groupId || 'ALL';
    const dateScope = opts.dateScope || '30D';
    const mode = opts.mode || 'SMART';
    const showDismissed = Boolean(opts.showDismissed);

    const maxHorizonDate = dateScope === '7D'
      ? this.addDays(today, 7)
      : (dateScope === '30D' ? this.addDays(today, 30) : '');

    const filteredSubTasks = (context.subordinateTasks || []).filter(t => {
      if (filterSubId !== 'ALL' && String(t.Primary_Assignee_ID) !== String(filterSubId)) return false;
      if (filterGroupId !== 'ALL' && String(t.Group_ID) !== String(filterGroupId)) return false;
      if (maxHorizonDate && t.Due_Date && t.Due_Date > maxHorizonDate) return false;
      return true;
    });

    const commanderLoadByDate = {};
    const preparedCommanderTasks = (context.commanderTasks || []).map(t => {
      if (t.Status !== 'COMPLETED' && t.Due_Date) {
        commanderLoadByDate[t.Due_Date] = (commanderLoadByDate[t.Due_Date] || 0) + 1;
      }
      return {
        task: t,
        refIds: this.parseRefIds(t.Notes),
        profile: this.extractProfile(t.Title, t.Product_Name, dict)
      };
    });

    const preparedCommanderRecs = (context.commanderRecurring || []).map(r => ({
      rec: r,
      profile: this.extractProfile(r.Template_Title, r.Product_Name, dict)
    }));

    const usedTaskIds = new Set();
    const rawSuggestions = [];
    const self = this;

    const makeSuggestion = (cfg) => {
      const refIds = cfg.sourceTasks.map(t => t.Task_ID);
      const refTag = '[REF:' + refIds.join(',') + ']';
      const subSummaryLines = cfg.sourceTasks.map(t =>
        '- ' + t.Primary_Assignee_Name + ': ' + t.Title + ' (' + t.Task_ID + ', hạn ' + self.formatVnDate(t.Due_Date) + ', tiến độ ' + t.Progress + '%)'
      );

      const normCombined = cfg.sourceTasks
        .map(t => self.applySynonyms(self.normalizeVi((t.Title || '') + ' ' + (t.Product_Name || '')), dict))
        .join(' ');

      const kpiMeta = self.suggestKpiMetadata(cfg.layer, cfg.sourceTasks, normCombined, dict, kpiPresets, cfg.verbMatch);

      const rawDue = cfg.dueDate || today;
      const safeDue = self.shiftToPrevWorkday(rawDue, holidays, today);
      const shiftedFromHoliday = (safeDue !== rawDue);

      const sugKey = 'L' + cfg.layer + '_' + refIds.slice().sort().join('_');
      const descText = cfg.description || ('Cấp dưới liên quan (' + cfg.sourceTasks.length + ' đầu việc):\n' + subSummaryLines.join('\n'));
      const notesText = (cfg.notePrefix ? (cfg.notePrefix + ' ') : '') + refTag;

      const sug = {
        sugKey,
        layer: cfg.layer,
        layerLabel: cfg.layerLabel,
        reasonBadge: cfg.reasonBadge,
        title: cfg.title,
        description: descText,
        notes: notesText,
        refIds,
        sourceTasks: cfg.sourceTasks,
        startDate: today,
        dueDate: safeDue,
        originalDueDate: rawDue,
        shiftedFromHoliday,
        dueTime: cfg.dueTime || '17:00',
        priority: cfg.priority,
        taskNature: kpiMeta.suggestedNature,
        frequencyType: 'NONE',
        repeatEndDate: '',
        groupId: cfg.sourceTasks[0].Group_ID || commander.Group_ID || 'GRP_001',
        groupName: cfg.sourceTasks[0].Group_Name || commander.Group_Name || '---',
        submitLevel: kpiMeta.submitLevel,
        complexityScope: kpiMeta.complexityScope,
        productName: kpiMeta.productName,
        planQuantity: kpiMeta.planQuantity,
        progressPlanText: kpiMeta.progressPlanText,
        taskBaseScore: kpiMeta.taskBaseScore,
        conversionCoeff: kpiMeta.conversionCoeff,
        hasPeriodicSource: kpiMeta.hasPeriodicSource,
        expanded: false
      };

      const crossRef = self.analyzeCrossReferences(
        sug,
        preparedCommanderTasks,
        preparedCommanderRecs,
        holidays,
        commanderLoadByDate,
        dict
      );

      sug.duplicateInfo = crossRef.duplicateInfo;
      sug.scheduleCheck = crossRef.scheduleCheck;
      sug.selected = !crossRef.duplicateInfo.isDuplicate;

      return sug;
    };

    // LỚP 1: ĐÔN ĐỐC & THÁO GỠ (Quá hạn HOẶC <= 3 ngày đến hạn mà tiến độ < 70%)
    if (mode !== 'CLUSTER_ONLY') {
      filteredSubTasks.forEach(t => {
        const daysLeft = t.Due_Date ? this.diffDays(t.Due_Date, today) : 99;
        const isOverdue = t.Status === 'OVERDUE' || (daysLeft !== null && daysLeft < 0);
        const isAtRisk = daysLeft !== null && daysLeft >= 0 && daysLeft <= 3 && (Number(t.Progress) || 0) < 70;

        if (isOverdue || isAtRisk) {
          usedTaskIds.add(t.Task_ID);
          const cleanContent = this._stripTrailingDateSuffix(t.Title);
          const suggestedDue = isOverdue ? today : (daysLeft >= 1 ? this.addDays(t.Due_Date, -1) : t.Due_Date);

          rawSuggestions.push(makeSuggestion({
            layer: 1,
            layerLabel: 'Lớp 1: Đôn đốc & Tháo gỡ',
            reasonBadge: isOverdue
              ? ('Quá hạn ' + Math.abs(daysLeft || 0) + ' ngày • Tiến độ ' + t.Progress + '%')
              : ('Còn ' + daysLeft + ' ngày đến hạn • Tiến độ ' + t.Progress + '%'),
            title: 'Kiểm tra, đôn đốc tiến độ và tháo gỡ vướng mắc: ' + cleanContent,
            dueDate: suggestedDue < today ? today : suggestedDue,
            priority: isOverdue ? 'URGENT' : 'HIGH',
            notePrefix: 'Đôn đốc đ/c ' + t.Primary_Assignee_Name + ' (' + (isOverdue ? 'đã quá hạn' : 'sắp đến hạn') + ').',
            sourceTasks: [t]
          }));
        }
      });
    }

    // LỚP 2: THẨM ĐỊNH & PHÊ DUYỆT (Việc văn bản, kế hoạch, báo cáo, đề xuất...)
    if (mode !== 'CLUSTER_ONLY') {
      filteredSubTasks.forEach(t => {
        if (usedTaskIds.has(t.Task_ID)) return;

        const normT = this.applySynonyms(this.normalizeVi(t.Title), dict);
        let matchedRule = null;
        for (let r = 0; r < dict.verbRules.length; r++) {
          const rule = dict.verbRules[r];
          if (rule.patterns.some(pat => normT.indexOf(pat) !== -1)) {
            matchedRule = rule;
            break;
          }
        }

        if (matchedRule) {
          usedTaskIds.add(t.Task_ID);
          const coreContent = this.stripLeadingExecutionVerb(t.Title);
          let sugDue = t.Due_Date ? this.addDays(t.Due_Date, -1) : today;
          if (sugDue < today) sugDue = (t.Due_Date && t.Due_Date >= today) ? t.Due_Date : today;

          rawSuggestions.push(makeSuggestion({
            layer: 2,
            layerLabel: 'Lớp 2: Thẩm định & Phê duyệt',
            reasonBadge: 'Văn bản / Kế hoạch • Cấp dưới hạn ' + this.formatVnDate(t.Due_Date),
            title: matchedRule.directivePrefix + ': ' + coreContent,
            dueDate: sugDue,
            priority: t.Priority === 'URGENT' ? 'URGENT' : 'HIGH',
            notePrefix: 'Thẩm định, phê duyệt sản phẩm của đ/c ' + t.Primary_Assignee_Name + '.',
            sourceTasks: [t],
            verbMatch: matchedRule
          }));
        }
      });
    }

    // LỚP 3: GOM CỤM CHỈ ĐẠO THEO NỘI DUNG TƯƠNG ĐỒNG (FUZZY CLUSTERING)
    const remainingTasks = filteredSubTasks.filter(t => !usedTaskIds.has(t.Task_ID));
    const preparedRem = remainingTasks.map(t => ({
      task: t,
      profile: this.extractProfile(t.Title, t.Product_Name, dict)
    }));

    if (mode === 'FOCUS_EACH') {
      preparedRem.forEach(item => {
        const t = item.task;
        const cleanContent = this._stripTrailingDateSuffix(t.Title);
        let sugDue = t.Due_Date || today;
        if (sugDue < today) sugDue = today;

        rawSuggestions.push(makeSuggestion({
          layer: 3,
          layerLabel: 'Lớp 3: Theo dõi trọng tâm',
          reasonBadge: 'Đ/c ' + t.Primary_Assignee_Name + ' • Tiến độ ' + t.Progress + '%',
          title: 'Theo dõi, kiểm tra và chỉ đạo thực hiện: ' + cleanContent,
          dueDate: sugDue,
          priority: (t.Priority === 'URGENT' || t.Priority === 'HIGH') ? 'HIGH' : 'MEDIUM',
          notePrefix: 'Theo dõi trực tiếp đ/c ' + t.Primary_Assignee_Name + '.',
          sourceTasks: [t]
        }));
      });
    } else {
      const visited = new Array(preparedRem.length).fill(false);
      const clusters = [];

      for (let i = 0; i < preparedRem.length; i++) {
        if (visited[i]) continue;
        visited[i] = true;
        const cluster = [preparedRem[i]];
        const queue = [preparedRem[i]];

        while (queue.length > 0) {
          const cur = queue.shift();
          for (let j = 0; j < preparedRem.length; j++) {
            if (visited[j]) continue;
            const sameGrp = Boolean(cur.task.Group_ID && cur.task.Group_ID === preparedRem[j].task.Group_ID);
            const sim = this.computeSimilarity(cur.profile, preparedRem[j].profile, sameGrp);
            if (sim.score >= 0.40) {
              visited[j] = true;
              cluster.push(preparedRem[j]);
              queue.push(preparedRem[j]);
            }
          }
        }
        clusters.push(cluster);
      }

      clusters.forEach(cluster => {
        const tasksInCluster = cluster.map(c => c.task);
        const earliestDue = tasksInCluster
          .map(t => t.Due_Date)
          .filter(Boolean)
          .sort()[0] || today;
        const safeEarliest = earliestDue < today ? today : earliestDue;
        const hasHigh = tasksInCluster.some(t => t.Priority === 'URGENT' || t.Priority === 'HIGH');

        if (tasksInCluster.length >= 2) {
          const coreTopic = this.buildClusterCoreTopic(cluster, dict);
          const uniqueSubs = Array.from(new Set(tasksInCluster.map(t => t.Primary_Assignee_Name)));

          rawSuggestions.push(makeSuggestion({
            layer: 3,
            layerLabel: 'Lớp 3: Gom cụm chỉ đạo',
            reasonBadge: 'Gom ' + tasksInCluster.length + ' đầu việc tương đồng (' + uniqueSubs.length + ' cán bộ)',
            title: 'Chỉ đạo, kiểm tra và đôn đốc công tác ' + coreTopic,
            dueDate: safeEarliest,
            priority: hasHigh ? 'HIGH' : 'MEDIUM',
            notePrefix: 'Chỉ đạo tổng hợp ' + tasksInCluster.length + ' việc của ' + uniqueSubs.join(', ') + '.',
            sourceTasks: tasksInCluster
          }));
        } else {
          const t = tasksInCluster[0];
          const cleanContent = this._stripTrailingDateSuffix(t.Title);
          rawSuggestions.push(makeSuggestion({
            layer: 3,
            layerLabel: 'Lớp 3: Chỉ đạo theo dõi',
            reasonBadge: '1 đầu việc độc lập • Đ/c ' + t.Primary_Assignee_Name,
            title: 'Kiểm tra, chỉ đạo triển khai: ' + cleanContent,
            dueDate: safeEarliest,
            priority: hasHigh ? 'HIGH' : 'MEDIUM',
            notePrefix: 'Chỉ đạo theo dõi đ/c ' + t.Primary_Assignee_Name + '.',
            sourceTasks: [t]
          }));
        }
      });
    }

    const dismissedSet = this.getDismissedSet(myId);
    let dismissedHiddenCount = 0;
    const finalSuggestions = [];

    rawSuggestions.forEach(sug => {
      sug.isDismissed = dismissedSet.has(sug.sugKey);
      if (sug.isDismissed && !showDismissed) {
        dismissedHiddenCount++;
        return;
      }
      finalSuggestions.push(sug);
    });

    finalSuggestions.sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer;
      if (a.duplicateInfo.isDuplicate !== b.duplicateInfo.isDuplicate) {
        return a.duplicateInfo.isDuplicate ? 1 : -1;
      }
      return String(a.dueDate).localeCompare(String(b.dueDate));
    });

    const stats = {
      scannedSubTasks: filteredSubTasks.length,
      totalSuggestions: finalSuggestions.length,
      layer1Count: finalSuggestions.filter(s => s.layer === 1).length,
      layer2Count: finalSuggestions.filter(s => s.layer === 2).length,
      layer3Count: finalSuggestions.filter(s => s.layer === 3).length,
      duplicateCount: finalSuggestions.filter(s => s.duplicateInfo.isDuplicate).length,
      selectedCount: finalSuggestions.filter(s => s.selected).length
    };

    return {
      suggestions: finalSuggestions,
      stats,
      dismissedHiddenCount
    };
  },

  /**
   * Tính lại đối chiếu trùng lặp & lịch nghỉ ngay lập tức khi chỉ huy sửa tay Tiêu đề hoặc Hạn
   */
  recheckSingleSuggestion(sug, context) {
    if (!sug || !context) return sug;
    const dict = this.buildMergedDictionary(context.dictionary);
    const holidays = context.holidays || [];
    const commanderLoadByDate = {};
    const preparedCommanderTasks = (context.commanderTasks || []).map(t => {
      if (t.Status !== 'COMPLETED' && t.Due_Date) {
        commanderLoadByDate[t.Due_Date] = (commanderLoadByDate[t.Due_Date] || 0) + 1;
      }
      return {
        task: t,
        refIds: this.parseRefIds(t.Notes),
        profile: this.extractProfile(t.Title, t.Product_Name, dict)
      };
    });
    const preparedCommanderRecs = (context.commanderRecurring || []).map(r => ({
      rec: r,
      profile: this.extractProfile(r.Template_Title, r.Product_Name, dict)
    }));

    const cross = this.analyzeCrossReferences(
      sug,
      preparedCommanderTasks,
      preparedCommanderRecs,
      holidays,
      commanderLoadByDate,
      dict
    );
    sug.duplicateInfo = cross.duplicateInfo;
    sug.scheduleCheck = cross.scheduleCheck;
    return sug;
  },

  // =========================================================================
  // 7. GỌI API LƯU HÀNG LOẠT & HUY HIỆU TIẾN ĐỘ CHA - CON [REF:...]
  // =========================================================================
  async saveSelectedSuggestions(selectedList, options) {
    if (!Array.isArray(selectedList) || selectedList.length === 0) {
      throw new Error('Vui lòng tích chọn ít nhất 1 gợi ý chỉ đạo trước khi lưu.');
    }

    const opts = options || {};
    const itemsPayload = selectedList.map(s => ({
      title: String(s.title || '').trim(),
      description: String(s.description || '').trim(),
      notes: String(s.notes || '').trim(),
      startDate: s.startDate || '',
      dueDate: s.dueDate || '',
      dueTime: s.dueTime || '17:00',
      priority: s.priority || 'HIGH',
      taskNature: s.taskNature || 'REGULAR',
      frequencyType: s.frequencyType || 'NONE',
      repeatEndDate: s.repeatEndDate || '',
      groupId: s.groupId || '',
      submitLevel: s.submitLevel || '',
      complexityScope: s.complexityScope || '',
      productName: s.productName || '',
      planQuantity: Number(s.planQuantity) || 1,
      progressPlanText: s.progressPlanText || '',
      taskBaseScore: Number(s.taskBaseScore) || 0,
      conversionCoeff: Number(s.conversionCoeff) || 1,
      forceCreate: Boolean(s.duplicateInfo && s.duplicateInfo.isDuplicate)
    })).filter(x => x.title);

    return ApiClient.call('directive.batchCreate', {
      syncCalendar: Boolean(opts.syncCalendar),
      sendZalo: Boolean(opts.sendZalo),
      items: itemsPayload
    }, { timeoutMs: 120000 });
  },

  computeRefProgressSummary(notesStr, refLookupMap) {
    const ids = this.parseRefIds(notesStr);
    if (!ids.length || !refLookupMap) return null;

    const found = ids.map(id => refLookupMap[id]).filter(Boolean);
    if (!found.length) return null;

    const completed = found.filter(t => t.Status === 'COMPLETED').length;
    const overdue = found.filter(t => t.Status === 'OVERDUE').length;
    const avgProgress = Math.round(
      found.reduce((sum, t) => sum + (t.Status === 'COMPLETED' ? 100 : (Number(t.Progress) || 0)), 0) / found.length
    );

    return {
      total: found.length,
      completed,
      overdue,
      avgProgress,
      tasks: found
    };
  },

  renderRefProgressBadge(notesStr, refLookupMap) {
    const info = this.computeRefProgressSummary(notesStr, refLookupMap);
    if (!info) return '';
    const colorBg = info.completed === info.total
      ? '#dcfce7'
      : (info.overdue > 0 ? '#fee2e2' : '#eff6ff');
    const colorTxt = info.completed === info.total
      ? '#166534'
      : (info.overdue > 0 ? '#b91c1c' : '#1d4ed8');
    const tooltip = info.tasks
      .map(t => t.Primary_Assignee_Name + ': ' + t.Title + ' (' + t.Progress + '%)')
      .join(' | ');
    const safeTip = (typeof App !== 'undefined' && typeof App.escapeHtml === 'function')
      ? App.escapeHtml(tooltip)
      : String(tooltip).replace(/"/g, '&quot;');

    return '<span class="da-ref-badge" title="' + safeTip +
      '" style="display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:10px;font-size:11px;font-weight:700;background:' +
      colorBg + ';color:' + colorTxt + ';white-space:nowrap;">👥 Cấp dưới: ' +
      info.completed + '/' + info.total + ' xong • TB ' + info.avgProgress + '%</span>';
  }
};

window.DirectiveAdvisor = DirectiveAdvisor;
