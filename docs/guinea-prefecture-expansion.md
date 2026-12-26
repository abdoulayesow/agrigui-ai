# Guinea Prefecture Expansion Plan

**Status:** Prefecture names are in `prisma/seed.ts` and the code; this document is the original plan  
**Requested by:** Stakeholders (2026-03-04)  
**Reason:** Current coverage uses only 8 administrative regions. Farmers identify with their prefecture (e.g. "Fria"), not the administrative region (e.g. "Boké"). Coverage is insufficient for real-world use.

---

## Current State (8 regions)

| Region | Notes |
|--------|-------|
| Conakry | Capital |
| Boké | Covers Fria, Boffa, Gaoual, Koundara by default |
| Kindia | Covers Coyah, Dubréka, Forécariah, Télimélé by default |
| Labé | Covers Koubia, Lélouma, Mali, Pita, Tougué by default |
| Mamou | Covers Dinguiraye by default |
| Kankan | Covers Kérouané, Kouroussa, Mandiana, Siguiri by default |
| Faranah | Covers Kissidougou by default |
| Nzérékoré | Covers Beyla, Guéckédou, Lola, Macenta, Yomou by default |

---

## Target State (34 locations)

| Zone | Prefectures |
|------|------------|
| **Conakry** | Conakry |
| **Basse-Guinée** | Boké, Fria, Boffa, Gaoual, Koundara, Coyah, Dubréka, Forécariah, Kindia, Télimélé |
| **Moyenne-Guinée** | Labé, Dalaba, Koubia, Lélouma, Mali, Pita, Tougué, Mamou, Dinguiraye |
| **Haute-Guinée** | Kankan, Faranah, Kissidougou, Kérouané, Kouroussa, Mandiana, Siguiri |
| **Guinée Forestière** | Nzérékoré, Beyla, Guéckédou, Lola, Macenta, Yomou |

---

## Files to Change

| File | Change |
|------|--------|
| `src/lib/country-config/guinea.ts` | Expand `regions[]`, `zones{}`, `regionCrops{}` with per-prefecture crops |
| `prisma/seed.ts` | Add new Region rows + additional suppliers per prefecture |
| No schema migration needed | Only new data rows, existing schema supports it |

---

## Per-Prefecture Crops (to define at implementation)

| Prefecture | Suggested Crops |
|-----------|----------------|
| Fria | riz, banane, manioc, palmier à huile |
| Boffa | riz, palmier à huile, anacarde, mangue |
| Gaoual | mil, sorgho, arachide, élevage |
| Koundara | mil, sorgho, arachide, élevage |
| Coyah | maraîchage, riz, banane, ananas |
| Dubréka | maraîchage, riz, palmier à huile |
| Forécariah | riz, palmier à huile, banane |
| Télimélé | riz, fonio, agrumes, café |
| Dalaba | pomme de terre, tomate, fraise, maraîchage |
| Koubia | fonio, élevage, maïs |
| Lélouma | pomme de terre, oignon, maraîchage |
| Mali | fonio, élevage, mil |
| Pita | pomme de terre, oignon, tomate, fonio |
| Tougué | fonio, maïs, élevage |
| Dinguiraye | arachide, maïs, riz, élevage |
| Kissidougou | riz, café, cacao, palmier à huile |
| Kérouané | riz, café, cacao, or (mining area) |
| Kouroussa | riz, maïs, arachide, élevage |
| Mandiana | riz, maïs, arachide, mangue |
| Siguiri | riz, maïs, mangue, arachide |
| Beyla | riz, café, cacao, hévéa |
| Guéckédou | riz, café, cacao, banane |
| Lola | riz, café, cacao, hévéa |
| Macenta | riz, café, cacao, palmier à huile |
| Yomou | riz, café, cacao, hévéa |

---

## Existing User Impact

- **Zero breaking changes** — existing Region rows are not modified
- Farmers already on Boké, Kindia, etc. keep their profile intact
- New prefectures are additive (new DB rows only)
- **Migration path for existing users:** No automatic migration. Users who selected a parent region (e.g. Boké) instead of their actual prefecture (e.g. Fria) will remain on Boké unless they manually update their region
- **Recommendation for next session:** Consider adding a "changer ma région" command so users can self-correct without full re-onboarding

---

## Implementation Notes

- No Prisma schema migration required (`Region` model already exists with `countryId`)
- Update `COUNTRY_REGIONS['GN']` in `prisma/seed.ts` to include all 34 entries
- Update `zones` in `guinea.ts` to map new prefectures to correct zones
- Add suppliers for key prefectures (Fria, Coyah, Siguiri, Guéckédou at minimum)
- Run `npx prisma db seed` against Neon after implementation (use `DATABASE_URL_UNPOOLED` if direct connection available, otherwise pooled URL works)
- Verify with: `SELECT name FROM "Region" WHERE "countryId" = 'GN' ORDER BY name;`
