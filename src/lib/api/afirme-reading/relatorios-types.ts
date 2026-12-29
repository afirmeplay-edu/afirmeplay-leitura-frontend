import type { IcaLearningLevel } from "@/lib/api/afirme-reading/ica-results";
import type { PerfilLeitorCode } from "@/lib/colors/reading-levels";

/**
 * Relatórios institucionais (/afirme-reading/relatorios).
 * Cada resposta pertence a uma única fonte e é discriminada por `fonte`.
 */

export type RelatorioFonte = "fluencia" | "ica";
export type RelatorioNivel = "escola" | "turma" | "aluno";
export type RelatorioTurno = "Matutino" | "Vespertino" | "Noturno" | "Integral";
/** O backend devolve string vazia quando a turma não tem turno. */
export type RelatorioTurnoValor = RelatorioTurno | "";

export type RelatorioNumero = number | null;

/* ---------- Consultas ---------- */

export interface RelatorioRecorteQuery {
  escolaId?: string;
  serieId?: string;
  turmaId?: string;
}

export interface RelatoriosFiltrosQuery extends RelatorioRecorteQuery {
  fonte: RelatorioFonte;
  avaliacaoId?: string;
}

export interface RelatorioTurmaQuery extends RelatorioRecorteQuery {
  fonte: RelatorioFonte;
}

export interface RelatorioPaginacaoQuery {
  page?: number;
  /** Padrão 20, máximo 100. */
  perPage?: number;
}

export interface RelatorioEscolarQuery extends RelatorioRecorteQuery, RelatorioPaginacaoQuery {
  fonte: RelatorioFonte;
  avaliacaoId: string;
}

export interface RelatorioRankingQuery extends RelatorioEscolarQuery {
  nivel: RelatorioNivel;
  turno?: RelatorioTurno;
}

/* ---------- Comum ---------- */

export interface RelatorioMunicipio {
  id: string;
  nome: string;
}

export interface RelatorioEscopo {
  nivel: "municipio" | "escola" | "turma";
  escolaId: string | null;
}

export interface RelatorioFiltrosAplicados {
  fonte: RelatorioFonte;
  avaliacaoId: string | null;
  escolaId: string | null;
  serieId: string | null;
  turmaId: string | null;
}

export interface RelatorioPaginacao {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

interface AvaliacaoBase {
  id: string;
  titulo: string;
  status: string;
  escolaIds: string[];
  serieIds: string[];
  turmaIds: string[];
}

export interface RelatorioAvaliacaoFluencia extends AvaliacaoBase {
  ano: number | null;
  edicao: string;
  edicaoLabel: string | null;
}

export interface RelatorioAvaliacaoIca extends AvaliacaoBase {
  subjectId: string | null;
  subjectName: string | null;
}

export interface RelatorioIdentificacaoEscola {
  escolaId: string | null;
  escolaNome: string | null;
}

export interface RelatorioIdentificacaoTurma extends RelatorioIdentificacaoEscola {
  serieId: string | null;
  serieNome: string | null;
  turmaId: string;
  turmaNome: string | null;
  turno: RelatorioTurnoValor;
}

/* ---------- Indicadores ---------- */

export interface RelatorioDistribuicaoItem<C extends string = string> {
  code: C;
  label: string;
  estudantes: RelatorioNumero;
  percentual: RelatorioNumero;
}

interface IndicadoresParticipacao {
  previstos: number;
  avaliados: number;
  participacao: RelatorioNumero;
}

export interface IndicadoresFluencia extends IndicadoresParticipacao {
  ifl: RelatorioNumero;
  leitoresFluentesPct: RelatorioNumero;
  preLeitoresPct: RelatorioNumero;
  ppmMedio: RelatorioNumero;
  precisaoMedia: RelatorioNumero;
  distribuicao: RelatorioDistribuicaoItem<PerfilLeitorCode>[];
}

export interface IndicadoresIca extends IndicadoresParticipacao {
  alfabetizados: RelatorioNumero;
  percentualGe743: RelatorioNumero;
  proficienciaMedia: RelatorioNumero;
  notaTctMedia: RelatorioNumero;
  notaProfMedia: RelatorioNumero;
  nota100Media: RelatorioNumero;
  distribuicao: RelatorioDistribuicaoItem<IcaLearningLevel>[];
}

export interface RelatorioHabilidade {
  codigo: string | null;
  descricao: string | null;
  questoes: string[];
  pontosMaximosPorEstudante: number;
  pesoRelativoPct: RelatorioNumero;
  desempenhoPct: RelatorioNumero;
}

export interface RelatorioHabilidades {
  pontosMaximos: number;
  tentativasValidas: number;
  itens: RelatorioHabilidade[];
}

/* ---------- Alunos ---------- */

interface AlunoBase {
  posicao: number | null;
  alunoId: string;
  nome: string | null;
  avaliado: boolean;
  status: string | null;
}

export interface RelatorioAlunoFluencia extends AlunoBase {
  nivel: PerfilLeitorCode | null;
  nivelLabel: string | null;
  ppm: RelatorioNumero;
  precisao: RelatorioNumero;
  prosodiaAdequada: boolean | null;
  prosodiaLabel: string | null;
  compreensaoAcertos: RelatorioNumero;
  compreensaoValidas: RelatorioNumero;
  compreensaoPct: RelatorioNumero;
}

export interface RelatorioQuestaoIca {
  numero: number | null;
  codigo: string | null;
  pontos: RelatorioNumero;
  pontosMaximos: RelatorioNumero;
  habilidadeCodigo: string | null;
  habilidadeDescricao: string | null;
}

export interface RelatorioAlunoIca extends AlunoBase {
  pontos: RelatorioNumero;
  leitura: RelatorioNumero;
  palavras: RelatorioNumero;
  texto: RelatorioNumero;
  proficiencia: RelatorioNumero;
  notaTct: RelatorioNumero;
  notaProf: RelatorioNumero;
  nota100: RelatorioNumero;
  nivel: string | null;
  alfabetizado: boolean | null;
  questoes: RelatorioQuestaoIca[];
}

/* ---------- Filtros ---------- */

export interface RelatorioFiltroEscola {
  id: string;
  municipioId: string;
  nome: string;
}

export interface RelatorioFiltroSerie {
  id: string;
  nome: string;
}

export interface RelatorioFiltroTurma {
  id: string;
  escolaId: string | null;
  serieId: string | null;
  nome: string;
  turno: RelatorioTurnoValor;
}

interface FiltrosBase<F extends RelatorioFonte, A> {
  fonte: F;
  fontes: Array<{ id: RelatorioFonte; label: string }>;
  municipio: RelatorioMunicipio;
  escopo: RelatorioEscopo;
  filtrosAplicados: RelatorioFiltrosAplicados;
  avaliacoes: A[];
  escolas: RelatorioFiltroEscola[];
  series: RelatorioFiltroSerie[];
  turmas: RelatorioFiltroTurma[];
}

export type RelatoriosFiltrosCatalogo =
  | FiltrosBase<"fluencia", RelatorioAvaliacaoFluencia>
  | FiltrosBase<"ica", RelatorioAvaliacaoIca>;

/* ---------- Relatório por Turma ---------- */

interface RelatorioCabecalho<F extends RelatorioFonte, A> {
  fonte: F;
  municipio: RelatorioMunicipio;
  avaliacao: A;
  escopo: RelatorioEscopo;
  filtrosAplicados: RelatorioFiltrosAplicados;
}

export interface RelatorioTurmaFluencia extends RelatorioCabecalho<"fluencia", RelatorioAvaliacaoFluencia> {
  turmas: Array<RelatorioIdentificacaoTurma & { indicadores: IndicadoresFluencia }>;
  total: { indicadores: IndicadoresFluencia };
}

export interface RelatorioTurmaIca extends RelatorioCabecalho<"ica", RelatorioAvaliacaoIca> {
  turmas: Array<
    RelatorioIdentificacaoTurma & { indicadores: IndicadoresIca; habilidades: RelatorioHabilidades }
  >;
  total: { indicadores: IndicadoresIca; habilidades: RelatorioHabilidades };
}

export type RelatorioTurma = RelatorioTurmaFluencia | RelatorioTurmaIca;

/* ---------- Relatório Escolar ---------- */

type LinhaEscola<I> = RelatorioIdentificacaoEscola & { posicao: number | null; indicadores: I };
type LinhaTurma<I> = RelatorioIdentificacaoTurma & { posicao: number | null; indicadores: I };
type LinhaAluno<I> = LinhaTurma<I> & { alunoId: string; nome: string | null; status: string | null };

interface ResultadosDetalhados<L> {
  linhas: L[];
  paginacao: RelatorioPaginacao;
}

type EscolarGranularidade<I, Aluno> =
  | { nivelGranularidade: "escola"; resultadosDetalhados: ResultadosDetalhados<LinhaEscola<I>> }
  | { nivelGranularidade: "turma"; resultadosDetalhados: ResultadosDetalhados<LinhaTurma<I>> }
  | {
      nivelGranularidade: "aluno";
      resultadosDetalhados: ResultadosDetalhados<LinhaAluno<I>>;
      alunos: Aluno[];
    };

export type RelatorioEscolarFluencia = RelatorioCabecalho<"fluencia", RelatorioAvaliacaoFluencia> & {
  estatisticasGerais: IndicadoresFluencia;
} & EscolarGranularidade<IndicadoresFluencia, RelatorioAlunoFluencia>;

export type RelatorioEscolarIca = RelatorioCabecalho<"ica", RelatorioAvaliacaoIca> & {
  estatisticasGerais: IndicadoresIca;
  habilidades: RelatorioHabilidades;
} & EscolarGranularidade<IndicadoresIca, RelatorioAlunoIca>;

export type RelatorioEscolar = RelatorioEscolarFluencia | RelatorioEscolarIca;

/* ---------- Ranking ---------- */

export interface RelatorioFaixaIca {
  quantidade: RelatorioNumero;
  percentual: RelatorioNumero;
}

type GrupoFluencia = Omit<IndicadoresFluencia, "distribuicao"> & { posicao: number | null };
type GrupoIca = Omit<IndicadoresIca, "distribuicao"> & {
  posicao: number | null;
  adequadoAvancado: RelatorioFaixaIca;
  abaixoDoBasico: RelatorioFaixaIca;
};

type RankingNivel<G, Aluno> =
  | { nivel: "escola"; itens: Array<RelatorioIdentificacaoEscola & G> }
  | { nivel: "turma"; itens: Array<RelatorioIdentificacaoTurma & G> }
  | { nivel: "aluno"; itens: Array<RelatorioIdentificacaoTurma & Aluno> };

interface RankingBase {
  filtrosAplicados: RelatorioFiltrosAplicados & { turno: RelatorioTurno | null };
  resumo: { totalLinhas: number; totalRanqueadas: number; totalSemAvaliados: number };
  paginacao: RelatorioPaginacao;
}

export type RelatorioRankingFluencia = Omit<
  RelatorioCabecalho<"fluencia", RelatorioAvaliacaoFluencia>,
  "filtrosAplicados"
> &
  RankingBase & { referencia: IndicadoresFluencia } & RankingNivel<GrupoFluencia, RelatorioAlunoFluencia>;

export type RelatorioRankingIca = Omit<RelatorioCabecalho<"ica", RelatorioAvaliacaoIca>, "filtrosAplicados"> &
  RankingBase & { referencia: IndicadoresIca } & RankingNivel<GrupoIca, Omit<RelatorioAlunoIca, "questoes">>;

export type RelatorioRanking = RelatorioRankingFluencia | RelatorioRankingIca;
