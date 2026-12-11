export interface GlossaryEntry {
  id?: string;
  es: string;
  en: string;
  zh: string;
  category: 'engineering' | 'legal' | 'ip' | 'commercial';
  notes?: string;
}

export const ICLOM_GLOSSARY: GlossaryEntry[] = [
  { es: 'reivindicación', en: 'patent claim', zh: '权利要求', category: 'ip', notes: 'Alcance jurídico de patente' },
  { es: 'prioridad PCT', en: 'PCT priority date', zh: 'PCT优先权', category: 'ip', notes: 'Tratado de Cooperación en Patentes' },
  { es: 'modelo de utilidad', en: 'utility model patent', zh: '实用新型专利', category: 'ip' },
  { es: 'retranqueo', en: 'stepped recess / setback', zh: '后退间隙/阶梯位', category: 'engineering' },
  { es: 'holgura', en: 'mechanical clearance / tolerance gap', zh: '配合间隙/公差间隙', category: 'engineering' },
  { es: 'arbitraje CIETAC', en: 'CIETAC arbitration', zh: '中国国际经济贸易仲裁委员会(CIETAC)仲裁', category: 'legal' },
  { es: 'doble eje hueco', en: 'double hollow shaft', zh: '双空心轴', category: 'engineering' },
  { es: 'subrogación', en: 'contract assignment / subrogation', zh: '合同转让', category: 'legal' },
  { es: 'fregadero enrasado', en: 'flush-mounted sink', zh: '齐平水槽', category: 'engineering' },
  { es: 'royalty', en: 'royalty', zh: '特许权使用费', category: 'commercial' },
  { es: 'acuerdo NNN', en: 'NNN Agreement (Non-Use, Non-Disclosure, Non-Circumvention)', zh: 'NNN保密防规避协议', category: 'legal' },
];
