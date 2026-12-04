import type { LabPanel, LabParam, RefRange } from './labCatalog'

// Beta-HCG qualitativo, sorologias (HIV, sífilis, VDRL, hepatites) e tipagem sanguínea ABO/Rh.
// Os resultados são qualitativos: a interpretação e a conduta cabem ao responsável técnico
// e ao médico assistente. Confira o método e o kit usados no seu laboratório.

const R = (text: string, min?: number, max?: number): RefRange => ({ text, min, max })
const all = (text: string, min?: number, max?: number) => ({ ALL: R(text, min, max) })

const num = (
  key: string,
  name: string,
  unit: string,
  ref: LabParam['ref'],
  extra: Partial<LabParam> = {}
): LabParam => ({ key, name, unit, ref, ...extra })

const txt = (
  key: string,
  name: string,
  refText: string,
  options: string[],
  normal: string[],
  unit = ''
): LabParam => ({ key, name, unit, ref: all(refText), options, normal })

const NR = ['Não reagente', 'Reagente']
const NR_IND = ['Não reagente', 'Reagente', 'Indeterminado']
const TITERS = ['Não reagente', '1:1', '1:2', '1:4', '1:8', '1:16', '1:32', '1:64', '1:128', '1:256']

const sero = (key: string, name: string, options: string[] = NR): LabParam =>
  txt(key, name, 'Não reagente', options, ['Não reagente'])

export const MORE_PANELS: LabPanel[] = [
  {
    id: 'BHCG',
    name: 'Beta-HCG qualitativo',
    short: 'Beta-HCG',
    material: 'Soro (ou urina, conforme o teste utilizado)',
    method: 'Imunocromatografia (teste qualitativo)',
    groups: [
      {
        name: 'Gravidez',
        params: [
          txt('bhcgq', 'Beta-HCG qualitativo', 'Negativo', ['Negativo', 'Positivo'], ['Negativo']),
          num('bhcgn', 'Beta-HCG quantitativo (quando realizado)', 'mUI/mL', all('Inferior a 5,0 (não gestante)')),
        ],
      },
    ],
  },
  {
    id: 'SOROLOGIA',
    name: 'Sorologias (HIV, sífilis, VDRL e hepatites)',
    short: 'Sorologias',
    material: 'Soro',
    method:
      'Imunoensaio (quimioluminescência ou ELISA) ou teste rápido imunocromatográfico, conforme o kit; VDRL por floculação',
    groups: [
      {
        name: 'HIV',
        params: [
          sero('hiv', 'Anti-HIV 1 e 2 (triagem)', NR_IND),
          sero('hiv_rapido', 'Teste rápido anti-HIV', NR_IND),
          txt('hiv_conf', 'Teste complementar / confirmatório (quando realizado)', '-', [], []),
        ],
      },
      {
        name: 'Sífilis',
        params: [
          sero('sif_trep', 'Teste treponêmico (FTA-ABS / TPHA / imunoensaio)', NR_IND),
          sero('sif_rapido', 'Teste rápido para sífilis', NR_IND),
        ],
      },
      {
        name: 'VDRL',
        params: [
          sero('vdrl', 'VDRL (qualitativo)'),
          txt('vdrl_titulo', 'VDRL (titulação)', 'Não reagente', TITERS, ['Não reagente']),
        ],
      },
      {
        name: 'Hepatite B',
        params: [
          sero('hbsag', 'HBsAg (antígeno de superfície)', NR_IND),
          txt('antihbs', 'Anti-HBs', 'Reagente indica imunidade', NR, []),
          num('antihbs_q', 'Anti-HBs (quantitativo)', 'mUI/mL', all('Superior a 10 (imune)')),
          sero('antihbc_total', 'Anti-HBc total', NR_IND),
          sero('antihbc_igm', 'Anti-HBc IgM', NR_IND),
          sero('hbeag', 'HBeAg'),
          sero('antihbe', 'Anti-HBe'),
        ],
      },
      {
        name: 'Hepatite C',
        params: [sero('antihcv', 'Anti-HCV', NR_IND)],
      },
      {
        name: 'Hepatite A',
        params: [
          sero('antihav_igm', 'Anti-HAV IgM'),
          txt('antihav_total', 'Anti-HAV total (IgG)', 'Reagente indica imunidade', NR, []),
        ],
      },
    ],
  },
  {
    id: 'TIPAGEM',
    name: 'Tipagem sanguínea (ABO e Rh)',
    short: 'ABO / Rh',
    material: 'Sangue total com EDTA',
    method: 'Hemaglutinação (prova direta e reversa)',
    groups: [
      {
        name: 'Tipagem',
        params: [
          txt('abo', 'Grupo sanguíneo (ABO)', '-', ['A', 'B', 'AB', 'O'], []),
          txt('rh', 'Fator Rh (D)', '-', ['Positivo', 'Negativo'], []),
          txt('du', 'Pesquisa de D fraco (Du)', '-', ['Não realizada', 'Negativo', 'Positivo'], []),
          txt('coombs', 'Coombs indireto (pesquisa de anticorpos irregulares)', 'Negativo', ['Negativo', 'Positivo'], ['Negativo']),
        ],
      },
    ],
  },
]
