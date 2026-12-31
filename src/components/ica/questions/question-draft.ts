import type {
  BankQuestion,
  BankQuestionDifficulty,
  BankQuestionImage,
  BankQuestionOptionPayload,
  BankQuestionType,
  CreateBankQuestionPayload,
  DictationMarks,
  QuestionPrintPreviewMode,
  QuestionPrintPreviewPayload,
  UpdateBankQuestionPayload,
} from "@/lib/api/afirme-reading/types";
import { hasDictationMarks, normalizeDictationMarks } from "@/lib/ica/dictation-marks";
import {
  buildQuestionHtml,
  editorHtmlFromStored,
  extractImageSources,
  htmlToPlainText,
  resolveQuestionAssetUrl,
  toStoredQuestionHtml,
} from "@/lib/ica/question-html";
import {
  MAX_QUESTION_OPTIONS,
  MIN_QUESTION_OPTIONS,
  normalizeQuestionType,
  optionLetter,
  QUESTION_DIFFICULTIES,
  questionCorrectFlags,
  questionDictatedWord,
  questionImageDescription,
  questionOptions,
  questionStimulus,
  validateDictatedWord,
} from "@/lib/ica/questions";

export interface OptionDraft {
  /** Chave estável para React/animação; a letra é sempre a posição. */
  key: string;
  text: string;
  image: string | BankQuestionImage | null;
  isCorrect: boolean;
}

export interface QuestionDraft {
  type: BankQuestionType;
  title: string;
  dictation: DictationMarks;
  /** Só no ditado: `word` (falado) ou `image` (figura). */
  stimulus: "word" | "image";
  /** Só no ditado. */
  dictatedWord: string;
  /** Descrição devolvida pela IA. Só leitura: trocar o enunciado apaga no servidor. */
  imageDescription: string;
  /** HTML do enunciado, com as imagens no lugar em que foram inseridas. */
  statementHtml: string;
  text: string;
  statementImages: string[];
  secondStatement: string;
  subjectId: string;
  gradeId: string;
  educationStageId: string;
  difficulty: string;
  skillId: string;
  value: string;
  topics: string;
  solution: string;
  options: OptionDraft[];
}

export type QuestionField =
  | "type"
  | "title"
  | "stimulus"
  | "dictatedWord"
  | "statementImages"
  | "text"
  | "subjectId"
  | "gradeId"
  | "value"
  | "options"
  | `option-${number}`;

export interface QuestionValidationError {
  field: QuestionField;
  message: string;
}

let keySeed = 0;
export function newOptionKey() {
  keySeed += 1;
  return `opt-${Date.now().toString(36)}-${keySeed}`;
}

export function emptyOption(): OptionDraft {
  return { key: newOptionKey(), text: "", image: null, isCorrect: false };
}

export function emptyQuestionDraft(type: BankQuestionType = "multipleChoice"): QuestionDraft {
  return {
    type,
    title: "",
    dictation: normalizeDictationMarks(null),
    stimulus: "word",
    dictatedWord: "",
    imageDescription: "",
    statementHtml: "",
    text: "",
    statementImages: [],
    secondStatement: "",
    subjectId: "",
    gradeId: "",
    educationStageId: "",
    difficulty: "",
    skillId: "",
    value: "1",
    topics: "",
    solution: "",
    options: Array.from({ length: 4 }, emptyOption),
  };
}

export function draftFromQuestion(question: BankQuestion): QuestionDraft {
  const type = normalizeQuestionType(question.type) ?? "multipleChoice";
  const correct = questionCorrectFlags(question);
  const options = questionOptions(question).map((option, index) => ({
    key: newOptionKey(),
    text: option.text ?? "",
    image: option.image ?? null,
    isCorrect: correct[index] === true,
  }));
  const storedHtml = question.formattedText?.trim()
    ? question.formattedText
    : buildQuestionHtml(question.text ?? "");
  const statementHtml = editorHtmlFromStored(storedHtml);
  return {
    type,
    title: question.title ?? "",
    dictation: normalizeDictationMarks(question.dictationMarks),
    stimulus: questionStimulus(question) === "image" ? "image" : "word",
    dictatedWord: questionDictatedWord(question),
    imageDescription: questionImageDescription(question),
    statementHtml,
    text: htmlToPlainText(statementHtml) || question.text?.trim() || "",
    statementImages: extractImageSources(statementHtml),
    secondStatement: question.secondStatement ?? "",
    subjectId: question.subject?.id ?? "",
    gradeId: question.grade?.id ?? "",
    educationStageId: question.educationStage?.id ?? "",
    difficulty: question.difficulty ?? "",
    skillId: question.skills?.[0] ?? "",
    value: question.value != null ? String(question.value) : "1",
    topics: (question.topics ?? []).filter((topic): topic is string => typeof topic === "string").join(", "),
    solution: htmlToPlainText(question.formattedSolution),
    // Ditado e produção chegam sem alternativas; se o usuário trocar para múltipla escolha, começa com 4 vazias.
    options: type === "multipleChoice" && options.length ? options : Array.from({ length: 4 }, emptyOption),
  };
}

export function optionImageSrc(image: OptionDraft["image"]) {
  if (!image) return null;
  return typeof image === "string" ? resolveQuestionAssetUrl(image) : resolveQuestionAssetUrl(image.imageUrl);
}

function parseValue(raw: string) {
  const normalized = raw.replace(",", ".").trim();
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

const QUESTION_NAME_MAX = 255;

export function statementPlainText(draft: Pick<QuestionDraft, "statementHtml" | "text">) {
  return htmlToPlainText(draft.statementHtml).trim() || draft.text.trim();
}

/** Texto enviado à API. Enunciado só com imagem usa um rótulo, porque `text` não pode ir vazio. */
export function statementTextForApi(draft: Pick<QuestionDraft, "statementHtml" | "text" | "statementImages">) {
  return statementPlainText(draft) || (draft.statementImages.length ? "Imagem" : "");
}

/** Mesmas regras do backend (CONTRATO_QUESTOES.md), com as mensagens do contrato em linguagem de tela. */
export function validateQuestionDraft(draft: QuestionDraft): QuestionValidationError[] {
  const errors: QuestionValidationError[] = [];
  const name = draft.title.trim();
  if (!name) errors.push({ field: "title", message: "Informe o nome da questão." });
  else if (name.length > QUESTION_NAME_MAX) {
    errors.push({ field: "title", message: `O nome da questão deve ter no máximo ${QUESTION_NAME_MAX} caracteres.` });
  }
  if (!statementPlainText(draft) && draft.statementImages.length === 0) {
    errors.push({ field: "text", message: "Informe o enunciado." });
  }
  if (!draft.subjectId) errors.push({ field: "subjectId", message: "Selecione a disciplina." });
  if (!draft.gradeId) errors.push({ field: "gradeId", message: "Selecione a série." });

  const value = parseValue(draft.value);
  if (!Number.isFinite(value) || value <= 0) {
    errors.push({ field: "value", message: "O valor deve ser um número maior que zero." });
  }

  if (draft.type === "dictation") {
    if (draft.stimulus === "image") {
      if (!draft.statementImages.length) {
        errors.push({ field: "statementImages", message: "Anexe a figura que o aluno vai nomear." });
      }
      return errors;
    }
    const message = validateDictatedWord(draft.dictatedWord);
    if (message) errors.push({ field: "dictatedWord", message });
    return errors;
  }
  if (draft.type === "text_production") return errors;

  if (draft.options.length < MIN_QUESTION_OPTIONS) {
    errors.push({ field: "options", message: "Informe pelo menos 2 alternativas." });
  } else if (draft.options.length > MAX_QUESTION_OPTIONS) {
    errors.push({ field: "options", message: "Informe no máximo 8 alternativas (letras A a H)." });
  }

  draft.options.forEach((option, index) => {
    if (!option.text.trim() && !option.image) {
      errors.push({
        field: `option-${index}`,
        message: `A alternativa ${optionLetter(index)} precisa de texto ou imagem.`,
      });
    }
  });

  const correctCount = draft.options.filter((option) => option.isCorrect).length;
  if (correctCount !== 1) {
    errors.push({ field: "options", message: "Marque exatamente uma alternativa correta." });
  }

  return errors;
}

function toOptionPayload(option: OptionDraft, index: number): BankQuestionOptionPayload {
  const payload: BankQuestionOptionPayload = {
    id: optionLetter(index),
    text: option.text.trim(),
    isCorrect: option.isCorrect === true,
  };
  if (option.image) payload.image = option.image;
  return payload;
}

function splitTopics(raw: string) {
  return raw
    .split(",")
    .map((topic) => topic.trim())
    .filter(Boolean);
}

function payloadDictation(draft: QuestionDraft): DictationMarks {
  const marks = normalizeDictationMarks(draft.dictation);
  return {
    ...marks,
    images: marks.images.filter((index) => index < draft.statementImages.length),
    options:
      draft.type === "multipleChoice"
        ? marks.options.filter((letter) => {
            const index = letter.charCodeAt(0) - "A".charCodeAt(0);
            return index >= 0 && index < draft.options.length;
          })
        : [],
  };
}

export function buildCreatePayload(draft: QuestionDraft): CreateBankQuestionPayload {
  const text = statementTextForApi(draft);
  const payload: CreateBankQuestionPayload = {
    title: draft.title.trim(),
    text,
    formattedText: toStoredQuestionHtml(draft.statementHtml),
    type: draft.type,
    subjectId: draft.subjectId,
    grade: draft.gradeId,
    value: parseValue(draft.value),
  };
  // Produção escrita e ditado nunca enviam `options`. Megafones só quando há marca ativa.
  if (draft.type === "multipleChoice") payload.options = draft.options.map(toOptionPayload);
  if (draft.type === "dictation") {
    payload.stimulus = draft.stimulus;
    if (draft.stimulus === "word") payload.dictatedWord = draft.dictatedWord.trim();
    if (draft.stimulus === "image" && draft.imageDescription.trim()) {
      payload.imageDescription = draft.imageDescription.trim();
    }
  }
  const marks = payloadDictation(draft);
  if (hasDictationMarks(marks)) payload.dictationMarks = marks;
  if (draft.secondStatement.trim()) payload.secondStatement = draft.secondStatement.trim();
  if (draft.educationStageId) payload.educationStageId = draft.educationStageId;
  if (QUESTION_DIFFICULTIES.includes(draft.difficulty as BankQuestionDifficulty)) {
    payload.difficulty = draft.difficulty as BankQuestionDifficulty;
  }
  if (draft.skillId) payload.skills = draft.skillId;
  const topics = splitTopics(draft.topics);
  if (topics.length) payload.topics = topics;
  if (draft.solution.trim()) payload.formattedSolution = buildQuestionHtml(draft.solution.trim());
  return payload;
}

/** Rascunho para a folha impressa. Não exige disciplina, série nem gabarito: isso não sai no papel. */
export function buildPrintPreviewPayload(
  draft: QuestionDraft,
  mode: QuestionPrintPreviewMode,
  questionId?: string
): QuestionPrintPreviewPayload | null {
  const text = statementTextForApi(draft);
  if (!text) return null;
  const payload: QuestionPrintPreviewPayload = {
    mode,
    title: draft.title.trim(),
    text,
    formattedText: toStoredQuestionHtml(draft.statementHtml),
    type: draft.type,
  };
  if (questionId) payload.id = questionId;
  if (draft.type === "multipleChoice") payload.options = draft.options.map(toOptionPayload);
  if (draft.type === "dictation") {
    payload.stimulus = draft.stimulus;
    if (draft.stimulus === "word" && draft.dictatedWord.trim()) payload.dictatedWord = draft.dictatedWord.trim();
    if (draft.stimulus === "image" && draft.imageDescription.trim()) {
      payload.imageDescription = draft.imageDescription.trim();
    }
  }
  const marks = payloadDictation(draft);
  if (hasDictationMarks(marks)) payload.dictationMarks = marks;
  if (draft.secondStatement.trim()) payload.secondStatement = draft.secondStatement.trim();
  return payload;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Só os campos alterados. Se as alternativas mudaram, manda a lista inteira (o backend substitui). */
export function buildUpdatePayload(initial: QuestionDraft, current: QuestionDraft): UpdateBankQuestionPayload {
  const payload: UpdateBankQuestionPayload = {};

  if (current.title.trim() !== initial.title.trim()) payload.title = current.title.trim();
  if (!same(current.dictation, initial.dictation)) {
    const marks = payloadDictation(current);
    payload.dictationMarks = hasDictationMarks(marks) ? marks : null;
  }
  if (toStoredQuestionHtml(current.statementHtml) !== toStoredQuestionHtml(initial.statementHtml)) {
    payload.text = statementTextForApi(current);
    payload.formattedText = toStoredQuestionHtml(current.statementHtml);
  }
  if (current.secondStatement.trim() !== initial.secondStatement.trim()) {
    payload.secondStatement = current.secondStatement.trim();
  }
  if (current.subjectId !== initial.subjectId) payload.subjectId = current.subjectId;
  if (current.gradeId !== initial.gradeId) payload.grade = current.gradeId;
  if (current.educationStageId !== initial.educationStageId) {
    payload.educationStageId = current.educationStageId || null;
  }
  if (current.difficulty !== initial.difficulty) {
    payload.difficulty = (current.difficulty || null) as BankQuestionDifficulty | null;
  }
  if (current.skillId !== initial.skillId) payload.skills = current.skillId || null;
  if (parseValue(current.value) !== parseValue(initial.value)) payload.value = parseValue(current.value);
  if (!same(splitTopics(current.topics), splitTopics(initial.topics))) payload.topics = splitTopics(current.topics);
  if (current.solution.trim() !== initial.solution.trim()) {
    payload.formattedSolution = current.solution.trim() ? buildQuestionHtml(current.solution.trim()) : "";
  }

  // O backend revalida o tipo final: vindo de ditado/produção, múltipla escolha exige `options`;
  // vindo de outro tipo, ditado falado exige `dictatedWord`. Figura omite a palavra. Ditado e
  // produção nunca levam `options`.
  const typeChanged = current.type !== initial.type;
  if (typeChanged) payload.type = current.type;

  const strip = (options: OptionDraft[]) =>
    options.map(({ text, image, isCorrect }) => ({ text: text.trim(), image, isCorrect }));
  if (current.type === "multipleChoice" && (typeChanged || !same(strip(current.options), strip(initial.options)))) {
    payload.options = current.options.map(toOptionPayload);
  }
  if (current.type === "dictation") {
    const stimulusChanged = typeChanged || current.stimulus !== initial.stimulus;
    const wordChanged = current.dictatedWord.trim() !== initial.dictatedWord.trim();
    if (stimulusChanged || (current.stimulus === "word" && wordChanged)) {
      payload.stimulus = current.stimulus;
      payload.dictatedWord = current.stimulus === "word" ? current.dictatedWord.trim() : null;
    }
    if (current.stimulus === "image") {
      const description = current.imageDescription.trim();
      const descriptionChanged = description !== initial.imageDescription.trim();
      // formattedText sem imageDescription apaga a descrição. Reenvia o texto visível quando a foto não mudou.
      if (description && (payload.formattedText !== undefined || descriptionChanged)) {
        payload.imageDescription = description;
      }
    }
  }

  return payload;
}

export function isDraftDirty(initial: QuestionDraft, current: QuestionDraft) {
  const { options: a, ...restA } = initial;
  const { options: b, ...restB } = current;
  const strip = (options: OptionDraft[]) => options.map(({ text, image, isCorrect }) => ({ text, image, isCorrect }));
  return !same(restA, restB) || (current.type === "multipleChoice" && !same(strip(a), strip(b)));
}
