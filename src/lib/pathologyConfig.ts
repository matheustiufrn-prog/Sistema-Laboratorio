// Configuração do módulo de patologia: o que é perguntado na solicitação (detalhes da amostra)
// e o que sai no laudo. A tela, a API e o PDF leem este mesmo arquivo; para incluir ou
// trocar uma opção, basta editar as listas abaixo.
//
// As classificações do laudo (Bethesda / Nomenclatura Brasileira para laudos citopatológicos
// cervicais, graduação, margens etc.) são apoio de preenchimento. A conferência e a assinatura
// são do profissional responsável pelo laudo.

export type PathologyKind = 'ANATOMOPATOLOGICO' | 'PREVENTIVO' | 'UTERINO'
export type PathologyStatus = 'SOLICITADO' | 'RECEBIDO' | 'LIBERADO' | 'CANCELADO'

export type FieldType = 'text' | 'textarea' | 'select' | 'multi' | 'date'

export interface FieldDef {
  key: string
  label: string
  type: FieldType
  options?: string[]
  placeholder?: string
  full?: boolean
}

export interface FieldGroup {
  title: string
  fields: FieldDef[]
}

export type FieldValues = Record<string, string | string[]>

export interface KindInfo {
  id: PathologyKind
  name: string
  short: string
  prefix: string
  requestLabel: string
  requestPlaceholder: string
  reportTitle: string
  // quais campos de texto livre o laudo tem
  macroscopy: boolean
  microscopy: boolean
  diagnosisLabel: string
  diagnosisRequired: boolean
  notesLabel: string
}

export const KINDS: KindInfo[] = [
  {
    id: 'ANATOMOPATOLOGICO',
    name: 'Anatomopatológico (biópsia / peça cirúrgica)',
    short: 'Anatomopatológico',
    prefix: 'AP',
    requestLabel: 'O que deve ser analisado (descrição do médico solicitante)',
    requestPlaceholder: 'Ex.: Avaliar tipo histológico, grau, margens cirúrgicas e invasão angiolinfática da lesão nodular.',
    reportTitle: 'LAUDO ANATOMOPATOLÓGICO',
    macroscopy: true,
    microscopy: true,
    diagnosisLabel: 'Diagnóstico',
    diagnosisRequired: true,
    notesLabel: 'Comentários e notas',
  },
  {
    id: 'PREVENTIVO',
    name: 'Preventivo (citopatológico do colo do útero)',
    short: 'Preventivo',
    prefix: 'CP',
    requestLabel: 'Observações do médico solicitante (opcional)',
    requestPlaceholder: 'Ex.: Paciente com corrimento e sangramento pós-coito; avaliar também a flora vaginal.',
    reportTitle: 'LAUDO CITOPATOLÓGICO DO COLO DO ÚTERO',
    macroscopy: false,
    microscopy: false,
    diagnosisLabel: 'Resultado',
    diagnosisRequired: false,
    notesLabel: 'Observações e recomendações',
  },
  {
    id: 'UTERINO',
    name: 'Análise uterina (colo, endométrio, curetagem, conização)',
    short: 'Análise uterina',
    prefix: 'UT',
    requestLabel: 'O que deve ser analisado (descrição do médico solicitante)',
    requestPlaceholder: 'Ex.: Pesquisar lesão intraepitelial e avaliar margens da conização; descartar hiperplasia de endométrio.',
    reportTitle: 'LAUDO HISTOPATOLÓGICO UTERINO',
    macroscopy: true,
    microscopy: true,
    diagnosisLabel: 'Diagnóstico',
    diagnosisRequired: true,
    notesLabel: 'Comentários e notas',
  },
]

export const kindInfo = (id: string): KindInfo | undefined => KINDS.find((k) => k.id === id)

export const URGENCY_LABEL: Record<string, string> = {
  ROTINA: 'Rotina',
  URGENTE: 'Urgente',
}

export const STATUS_LABEL: Record<PathologyStatus, string> = {
  SOLICITADO: 'Solicitado',
  RECEBIDO: 'Amostra recebida',
  LIBERADO: 'Laudo liberado',
  CANCELADO: 'Cancelado',
}

const YES_NO = ['Não', 'Sim']
const YES_NO_UNKNOWN = ['Não', 'Sim', 'Não sabe']

// ---------------------------------------------------------------------------
// Detalhes da amostra (preenchidos na solicitação)
// ---------------------------------------------------------------------------
export const REQUEST_GROUPS: Record<PathologyKind, FieldGroup[]> = {
  ANATOMOPATOLOGICO: [
    {
      title: 'Material enviado',
      fields: [
        {
          key: 'specimenType',
          label: 'Tipo de material',
          type: 'select',
          options: [
            'Biópsia incisional',
            'Biópsia excisional',
            'Biópsia por agulha (core biopsy)',
            'Biópsia por punch',
            'Peça cirúrgica',
            'Curetagem / raspado',
            'Congelação intraoperatória',
            'Outro',
          ],
        },
        { key: 'site', label: 'Órgão / local anatômico', type: 'text', placeholder: 'Ex.: mama, pele do antebraço, estômago' },
        { key: 'laterality', label: 'Lateralidade', type: 'select', options: ['Não se aplica', 'Direita', 'Esquerda', 'Bilateral'] },
        { key: 'fragments', label: 'Nº de fragmentos / frascos', type: 'text', placeholder: 'Ex.: 3 fragmentos em 1 frasco' },
        { key: 'size', label: 'Dimensões aproximadas', type: 'text', placeholder: 'Ex.: 1,2 x 0,8 x 0,5 cm' },
        { key: 'lesion', label: 'Aspecto da lesão', type: 'text', placeholder: 'Ex.: nodular, ulcerada, pigmentada' },
        { key: 'orientation', label: 'Orientação / marcação da peça', type: 'text', placeholder: 'Ex.: fio curto = superior, fio longo = lateral' },
        { key: 'containers', label: 'Identificação dos frascos', type: 'textarea', full: true, placeholder: 'Ex.: Frasco 1: lesão principal. Frasco 2: margem inferior.' },
      ],
    },
    {
      title: 'Fixação',
      fields: [
        {
          key: 'fixative',
          label: 'Fixador',
          type: 'select',
          options: ['Formol 10% tamponado', 'Formol 10% (não tamponado)', 'Álcool 70%', 'A fresco (sem fixador)', 'Outro'],
        },
        {
          key: 'packaging',
          label: 'Acondicionamento',
          type: 'select',
          options: ['Frasco único', 'Mais de um frasco', 'Lâmina(s)', 'Bloco(s) de parafina'],
        },
      ],
    },
    {
      title: 'Estudos solicitados',
      fields: [
        { key: 'margins', label: 'Avaliação de margens cirúrgicas', type: 'select', options: YES_NO },
        { key: 'lymphNodes', label: 'Pesquisa de linfonodos', type: 'select', options: YES_NO },
        {
          key: 'specialStains',
          label: 'Colorações especiais',
          type: 'multi',
          full: true,
          options: ['PAS', 'Grocott (fungos)', 'Ziehl-Neelsen (BAAR)', 'Gram', 'Tricrômico de Masson', 'Vermelho Congo', 'Perls (ferro)', 'Mucicarmim', 'Outras'],
        },
        { key: 'ihc', label: 'Imuno-histoquímica (marcadores solicitados)', type: 'textarea', full: true, placeholder: 'Ex.: RE, RP, HER2, Ki-67' },
        { key: 'previousExam', label: 'Exame anterior (nº, data e resultado)', type: 'text', full: true },
        { key: 'review', label: 'Revisão de lâminas ou blocos de outro serviço', type: 'select', options: YES_NO },
      ],
    },
  ],

  PREVENTIVO: [
    {
      title: 'Motivo e anamnese',
      fields: [
        {
          key: 'reason',
          label: 'Motivo do exame',
          type: 'select',
          options: ['Rastreamento', 'Repetição (exame anterior alterado ou insatisfatório)', 'Seguimento (após tratamento)'],
        },
        {
          key: 'previousPreventive',
          label: 'Já fez exame preventivo?',
          type: 'select',
          options: ['Nunca fez', 'Sim, há menos de 1 ano', 'Sim, de 1 a 3 anos', 'Sim, há mais de 3 anos', 'Não sabe'],
        },
        { key: 'dum', label: 'Data da última menstruação (DUM)', type: 'date' },
        { key: 'pregnant', label: 'Está grávida?', type: 'select', options: YES_NO_UNKNOWN },
        { key: 'menopause', label: 'Está na menopausa?', type: 'select', options: YES_NO },
        { key: 'iud', label: 'Usa DIU?', type: 'select', options: YES_NO },
        { key: 'pill', label: 'Usa pílula anticoncepcional?', type: 'select', options: YES_NO },
        { key: 'hormone', label: 'Usa hormônio ou remédio para a menopausa?', type: 'select', options: YES_NO },
        { key: 'radiotherapy', label: 'Fez radioterapia pélvica?', type: 'select', options: YES_NO },
        { key: 'bleeding', label: 'Sangramento após relações sexuais?', type: 'select', options: YES_NO },
        { key: 'bleedingMenopause', label: 'Sangramento após a menopausa?', type: 'select', options: ['Não', 'Sim', 'Não se aplica'] },
        { key: 'hpvVaccine', label: 'Vacinada contra HPV?', type: 'select', options: YES_NO_UNKNOWN },
      ],
    },
    {
      title: 'Exame clínico e coleta',
      fields: [
        {
          key: 'cervixInspection',
          label: 'Inspeção do colo',
          type: 'select',
          options: ['Colo normal', 'Colo alterado', 'Colo ausente (histerectomia)', 'Colo não visualizado'],
        },
        {
          key: 'sampleSite',
          label: 'Local da coleta',
          type: 'multi',
          options: ['Ectocérvice', 'Endocérvice', 'Fundo de saco vaginal', 'Cúpula vaginal', 'Outro'],
        },
        {
          key: 'method',
          label: 'Técnica de coleta',
          type: 'select',
          options: ['Espátula de Ayre e escova endocervical', 'Citobrush', 'Meio líquido', 'Outra'],
        },
        { key: 'slides', label: 'Nº de lâminas', type: 'text' },
        {
          key: 'fixative',
          label: 'Fixação',
          type: 'select',
          options: ['Álcool 96% (frasco)', 'Spray fixador', 'Meio líquido (frasco)', 'Outra'],
        },
        { key: 'observations', label: 'Observações da coleta', type: 'textarea', full: true, placeholder: 'Ex.: pouco material, sangramento durante a coleta' },
      ],
    },
  ],

  UTERINO: [
    {
      title: 'Material e procedimento',
      fields: [
        {
          key: 'procedure',
          label: 'Procedimento / material',
          type: 'select',
          options: [
            'Biópsia de colo do útero (dirigida por colposcopia)',
            'Biópsia de colo do útero (sem colposcopia)',
            'Biópsia de endométrio (Pipelle)',
            'Curetagem uterina (endométrio)',
            'Curetagem endocervical',
            'Conização / CAF (alça diatérmica)',
            'Polipectomia (pólipo endometrial)',
            'Polipectomia (pólipo endocervical)',
            'Miomectomia',
            'Histerectomia (peça cirúrgica)',
            'Outro',
          ],
        },
        {
          key: 'site',
          label: 'Topografia',
          type: 'multi',
          options: ['Colo uterino (ectocérvice)', 'Canal endocervical', 'Endométrio', 'Miométrio', 'Útero (peça inteira)', 'Outro'],
        },
        { key: 'fragments', label: 'Nº de fragmentos / frascos', type: 'text' },
        { key: 'size', label: 'Dimensões aproximadas', type: 'text', placeholder: 'Ex.: 2,0 x 1,5 x 0,8 cm' },
        { key: 'clock', label: 'Localização no colo (horas do relógio)', type: 'text', placeholder: 'Ex.: 12h e 6h' },
        {
          key: 'fixative',
          label: 'Fixador',
          type: 'select',
          options: ['Formol 10% tamponado', 'Formol 10% (não tamponado)', 'Outro'],
        },
      ],
    },
    {
      title: 'Dados clínicos e ginecológicos',
      fields: [
        { key: 'dum', label: 'Data da última menstruação (DUM)', type: 'date' },
        { key: 'menopausalStatus', label: 'Status menopausal', type: 'select', options: ['Pré-menopausa', 'Perimenopausa', 'Pós-menopausa'] },
        { key: 'pregnancy', label: 'Gestação', type: 'select', options: YES_NO_UNKNOWN },
        { key: 'iud', label: 'Usa DIU?', type: 'select', options: YES_NO },
        {
          key: 'hormone',
          label: 'Terapia hormonal',
          type: 'select',
          options: ['Não', 'Reposição hormonal', 'Tamoxifeno', 'Anticoncepcional hormonal', 'Outra'],
        },
        { key: 'bleeding', label: 'Sangramento uterino anormal', type: 'select', options: YES_NO },
        { key: 'endometrialThickness', label: 'Espessura endometrial (ultrassom)', type: 'text', placeholder: 'Ex.: 12 mm' },
        {
          key: 'previousCytology',
          label: 'Citologia anterior',
          type: 'select',
          options: ['Não realizada', 'Sem alteração', 'ASC-US', 'ASC-H', 'LSIL (lesão de baixo grau)', 'HSIL (lesão de alto grau)', 'AGC (atipia glandular)', 'Outra'],
        },
        {
          key: 'hpvTest',
          label: 'Teste de HPV',
          type: 'select',
          options: ['Não realizado', 'Negativo', 'Positivo (tipos 16/18)', 'Positivo (outros tipos de alto risco)'],
        },
        { key: 'colposcopy', label: 'Achados da colposcopia', type: 'textarea', full: true },
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Campos estruturados do laudo (preenchidos na liberação)
// ---------------------------------------------------------------------------
const ADEQUACY_HISTO: FieldDef = {
  key: 'sampleAdequacy',
  label: 'Adequação do material',
  type: 'select',
  options: ['Adequado para diagnóstico', 'Material escasso', 'Material inadequado / insuficiente'],
}

export const REPORT_GROUPS: Record<PathologyKind, FieldGroup[]> = {
  ANATOMOPATOLOGICO: [
    { title: 'Material', fields: [ADEQUACY_HISTO] },
    {
      title: 'Dados oncológicos (quando aplicável)',
      fields: [
        { key: 'histologicType', label: 'Tipo histológico', type: 'text', full: true },
        {
          key: 'grade',
          label: 'Grau histológico',
          type: 'select',
          options: ['Não se aplica', 'Grau 1 (bem diferenciado)', 'Grau 2 (moderadamente diferenciado)', 'Grau 3 (pouco diferenciado)', 'Indeterminado'],
        },
        { key: 'tumorSize', label: 'Dimensão do tumor', type: 'text', placeholder: 'Ex.: 2,4 cm' },
        {
          key: 'margins',
          label: 'Margens cirúrgicas',
          type: 'select',
          options: ['Não se aplica', 'Livres de neoplasia', 'Comprometidas', 'Exíguas (próximas)', 'Não avaliáveis'],
        },
        { key: 'marginDistance', label: 'Distância da menor margem', type: 'text', placeholder: 'Ex.: 3 mm' },
        { key: 'lvi', label: 'Invasão angiolinfática', type: 'select', options: ['Não se aplica', 'Ausente', 'Presente', 'Indeterminada'] },
        { key: 'pni', label: 'Invasão perineural', type: 'select', options: ['Não se aplica', 'Ausente', 'Presente', 'Indeterminada'] },
        { key: 'nodes', label: 'Linfonodos (examinados / comprometidos)', type: 'text', placeholder: 'Ex.: 12 examinados, 2 comprometidos' },
        { key: 'ptnm', label: 'Estadiamento patológico (pTNM)', type: 'text' },
        { key: 'ihcResult', label: 'Imuno-histoquímica (resultado)', type: 'textarea', full: true },
        { key: 'stainsResult', label: 'Colorações especiais (resultado)', type: 'textarea', full: true },
      ],
    },
  ],

  PREVENTIVO: [
    {
      title: 'Adequabilidade da amostra',
      fields: [
        { key: 'adequacy', label: 'Amostra', type: 'select', options: ['Satisfatória', 'Insatisfatória'] },
        {
          key: 'unsatReason',
          label: 'Motivo (se insatisfatória)',
          type: 'multi',
          full: true,
          options: [
            'Material acelular ou hipocelular (menos de 10% do esfregaço)',
            'Leitura prejudicada (mais de 75% do esfregaço) por sangue',
            'Leitura prejudicada (mais de 75% do esfregaço) por piócitos',
            'Leitura prejudicada (mais de 75% do esfregaço) por artefatos de dessecamento',
            'Leitura prejudicada (mais de 75% do esfregaço) por contaminantes externos',
            'Leitura prejudicada (mais de 75% do esfregaço) por intensa superposição celular',
            'Outro',
          ],
        },
        {
          key: 'epithelia',
          label: 'Epitélios representados na amostra',
          type: 'multi',
          full: true,
          options: ['Escamoso', 'Glandular (endocervical)', 'Metaplásico'],
        },
      ],
    },
    {
      title: 'Diagnóstico descritivo',
      fields: [
        {
          key: 'category',
          label: 'Categoria',
          type: 'select',
          full: true,
          options: [
            'Dentro dos limites da normalidade no material examinado',
            'Alterações celulares benignas (reativas ou reparativas)',
            'Atipias de significado indeterminado',
            'Anormalidades em células epiteliais escamosas',
            'Anormalidades em células epiteliais glandulares',
            'Outras neoplasias malignas',
          ],
        },
        {
          key: 'benign',
          label: 'Alterações celulares benignas',
          type: 'multi',
          full: true,
          options: ['Inflamação', 'Metaplasia escamosa imatura', 'Reparação', 'Atrofia com inflamação', 'Radiação', 'Outras'],
        },
        {
          key: 'atypia',
          label: 'Atipias de significado indeterminado',
          type: 'select',
          full: true,
          options: [
            'Não se aplica',
            'Células escamosas atípicas de significado indeterminado, possivelmente não neoplásicas (ASC-US)',
            'Células escamosas atípicas de significado indeterminado, não se podendo afastar lesão intraepitelial de alto grau (ASC-H)',
            'Células glandulares atípicas, possivelmente não neoplásicas',
            'Células glandulares atípicas, não se podendo afastar lesão intraepitelial de alto grau',
            'Células atípicas de origem indefinida, possivelmente não neoplásicas',
            'Células atípicas de origem indefinida, não se podendo afastar lesão de alto grau',
          ],
        },
        {
          key: 'squamous',
          label: 'Células epiteliais escamosas',
          type: 'select',
          full: true,
          options: [
            'Não se aplica',
            'Lesão intraepitelial de baixo grau (LSIL), compreendendo efeito citopático pelo HPV e NIC I',
            'Lesão intraepitelial de alto grau (HSIL), compreendendo NIC II e NIC III',
            'Lesão intraepitelial de alto grau, não podendo excluir microinvasão',
            'Carcinoma epidermoide invasor',
          ],
        },
        {
          key: 'glandular',
          label: 'Células epiteliais glandulares',
          type: 'select',
          full: true,
          options: [
            'Não se aplica',
            'Adenocarcinoma in situ (AIS)',
            'Adenocarcinoma invasor: cervical',
            'Adenocarcinoma invasor: endometrial',
            'Adenocarcinoma invasor: sem outras especificações',
          ],
        },
        { key: 'otherMalignant', label: 'Outras neoplasias malignas', type: 'text', full: true },
      ],
    },
    {
      title: 'Microbiologia',
      fields: [
        {
          key: 'micro',
          label: 'Microorganismos identificados',
          type: 'multi',
          full: true,
          options: [
            'Lactobacillus sp.',
            'Cocos',
            'Bacilos supracitoplasmáticos (sugestivos de Gardnerella/Mobiluncus)',
            'Outros bacilos',
            'Candida sp.',
            'Trichomonas vaginalis',
            'Actinomyces sp.',
            'Efeito citopático compatível com Herpesvírus',
            'Chlamydia sp.',
            'Outros',
          ],
        },
      ],
    },
  ],

  UTERINO: [
    { title: 'Material', fields: [ADEQUACY_HISTO] },
    {
      title: 'Achados uterinos',
      fields: [
        {
          key: 'cervixLesion',
          label: 'Colo uterino',
          type: 'select',
          full: true,
          options: [
            'Não se aplica',
            'Sem lesão intraepitelial ou neoplásica',
            'Cervicite crônica',
            'Metaplasia escamosa',
            'Efeito citopático do HPV',
            'NIC 1 (lesão intraepitelial de baixo grau)',
            'NIC 2 (lesão intraepitelial de alto grau)',
            'NIC 3 / carcinoma in situ (lesão intraepitelial de alto grau)',
            'Carcinoma epidermoide microinvasor',
            'Carcinoma epidermoide invasor',
            'Adenocarcinoma in situ',
            'Adenocarcinoma invasor',
          ],
        },
        {
          key: 'endometrium',
          label: 'Endométrio',
          type: 'select',
          full: true,
          options: [
            'Não se aplica',
            'Fase proliferativa',
            'Fase secretora inicial',
            'Fase secretora tardia',
            'Endométrio menstrual',
            'Endométrio atrófico',
            'Endométrio em fase disfuncional',
            'Hiperplasia sem atipias',
            'Hiperplasia com atipias (neoplasia intraepitelial endometrioide)',
            'Pólipo endometrial',
            'Adenocarcinoma endometrioide',
            'Outro',
          ],
        },
        {
          key: 'conizationMargins',
          label: 'Margens (conização / CAF)',
          type: 'select',
          options: ['Não se aplica', 'Livres', 'Comprometidas (ectocervical)', 'Comprometidas (endocervical)', 'Comprometidas (ectocervical e endocervical)'],
        },
        { key: 'hpvEffect', label: 'Efeito citopático do HPV', type: 'select', options: ['Ausente', 'Presente'] },
        { key: 'ihcResult', label: 'Imuno-histoquímica (p16, Ki-67 etc.)', type: 'textarea', full: true },
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Funções de apoio (usadas na tela, na API e no PDF)
// ---------------------------------------------------------------------------
const pad = (n: number, size: number) => String(n).padStart(size, '0')

export function protocolOf(kind: string, number: number, createdAt: Date | string) {
  const prefix = kindInfo(kind)?.prefix ?? 'PT'
  const year = new Date(createdAt).getFullYear()
  return `${prefix}-${year}-${pad(number, 5)}`
}

function limit(value: unknown, max: number) {
  return String(value ?? '').replace(/\r/g, '').trim().slice(0, max)
}

// Mantém só os campos previstos na configuração e valida as opções das listas.
export function cleanValues(groups: FieldGroup[], raw: unknown): FieldValues {
  const source = (raw ?? {}) as Record<string, unknown>
  const out: FieldValues = {}

  for (const group of groups) {
    for (const field of group.fields) {
      const value = source[field.key]

      if (field.type === 'multi') {
        const list = Array.isArray(value) ? value : []
        const allowed = new Set(field.options ?? [])
        const picked = list.map((v) => limit(v, 200)).filter((v) => allowed.has(v))
        if (picked.length) out[field.key] = Array.from(new Set(picked))
        continue
      }

      if (field.type === 'select') {
        const v = limit(value, 200)
        if (v && (field.options ?? []).includes(v)) out[field.key] = v
        continue
      }

      const v = limit(value, field.type === 'textarea' ? 3000 : 300)
      if (v) out[field.key] = v
    }
  }

  return out
}

export function displayValue(field: FieldDef, value: unknown) {
  if (Array.isArray(value)) return value.join('; ')
  const v = String(value ?? '').trim()
  if (field.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split('-')
    return `${d}/${m}/${y}`
  }
  return v
}

// Lista de "rótulo: valor" só com o que foi preenchido, agrupada como na configuração.
export function filledGroups(groups: FieldGroup[], values: unknown) {
  const source = (values ?? {}) as Record<string, unknown>
  return groups
    .map((group) => ({
      title: group.title,
      rows: group.fields
        .map((field) => ({ field, text: displayValue(field, source[field.key]) }))
        .filter((r) => r.text),
    }))
    .filter((g) => g.rows.length > 0)
}

// Resumo curto do material para listas e tabelas.
export function sampleSummary(kind: string, details: unknown) {
  const d = (details ?? {}) as Record<string, unknown>
  const first = (...keys: string[]) => {
    for (const k of keys) {
      const v = d[k]
      const text = Array.isArray(v) ? v.join(', ') : String(v ?? '').trim()
      if (text) return text
    }
    return ''
  }

  if (kind === 'ANATOMOPATOLOGICO') {
    return [first('specimenType'), first('site')].filter(Boolean).join(' - ') || 'Material não detalhado'
  }
  if (kind === 'PREVENTIVO') {
    return first('reason') ? `Citopatológico (${first('reason').toLowerCase()})` : 'Citopatológico do colo do útero'
  }
  return [first('procedure'), first('site')].filter(Boolean).join(' - ') || 'Material não detalhado'
}
