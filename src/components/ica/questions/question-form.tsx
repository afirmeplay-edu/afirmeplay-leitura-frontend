"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, ImagePlus, Info, Loader2, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { createBankQuestion, describeQuestionImage, previewQuestionImage, updateBankQuestion } from "@/lib/api/afirme-reading/questions";
import type { BankQuestion, BankQuestionType } from "@/lib/api/afirme-reading/types";
import { normalizeApiError } from "@/lib/api/errors";
import { normalizeQuestionSaveError } from "@/lib/ica/question-save-errors";
import { formatSkillLabel, listSkills, type CatalogSkill } from "@/lib/api/question-catalog";
import { SkillPickerField } from "@/components/ica/questions/skill-picker-field";
import { ROUTES } from "@/config/routes";
import { ICA_BRAND } from "@/lib/ica/brand";
import { buildQuestionHtml, extractImageSources, htmlToPlainText, isDataImageUrl, resolveQuestionAssetUrl, toStoredQuestionHtml } from "@/lib/ica/question-html";
import {
  DICTATED_WORD_MAX_LENGTH,
  ICA_QUESTION_TYPES,
  QUESTION_DIFFICULTIES,
  QUESTION_TYPE_HINT,
  QUESTION_TYPE_LABEL,
  optionLetter,
  questionImageDescription,
  type QuestionPreviewModel,
} from "@/lib/ica/questions";
import { cn } from "@/lib/utils";
import { useQuestionCatalog } from "@/hooks/use-question-catalog";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes";
import {
  buildCreatePayload,
  buildUpdatePayload,
  draftFromQuestion,
  emptyQuestionDraft,
  isDraftDirty,
  optionImageSrc,
  validateQuestionDraft,
  type QuestionDraft,
  type QuestionField,
} from "@/components/ica/questions/question-draft";
import { QuestionOptionsEditor } from "@/components/ica/questions/question-options-editor";
import { StatementEditor } from "@/components/ica/questions/statement-editor";
import { DictationMarkButton } from "@/components/ica/questions/dictation-marks-editor";
import { QuestionPreview } from "@/components/ica/questions/question-preview";
import { QuestionPrintPreview } from "@/components/ica/questions/question-print-preview";
import { OriginBadge, ScopeBadge } from "@/components/ica/questions/question-badges";
import { FormPage } from "@/components/shared/form-page";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const NONE = "__none__";
const MAX_STATEMENT_IMAGES = 8;

function remapImageMarks(previous: string[], next: string[], marks: number[]) {
  const nextIndex = new Map(next.map((src, index) => [src, index]));
  return marks
    .map((index) => nextIndex.get(previous[index]))
    .filter((index): index is number => index != null)
    .sort((left, right) => left - right);
}

function htmlWithoutImage(html: string, index: number) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.body.querySelectorAll("img")[index]?.remove();
  return doc.body.innerHTML;
}

type FieldErrors = Partial<Record<QuestionField, string>>;

interface QuestionFormProps {
  mode: "create" | "edit";
  question?: BankQuestion;
  /** Tipo inicial na criação (ex.: vindo do construtor com `?tipo=dictation`). */
  initialType?: BankQuestionType;
  onSaved?: (question: BankQuestion) => void;
}

const TYPE_DESCRIPTION: Record<BankQuestionType, string> = {
  multipleChoice: "Questão de múltipla escolha.",
  dictation: "Ditado por palavra falada ou por figura.",
  text_production: "Comando de produção escrita, como um bilhete.",
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs font-medium text-red-700" role="alert">
      {message}
    </p>
  );
}

export function QuestionForm({ mode, question, initialType, onSaved }: QuestionFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLDivElement>(null);
  const { subjects, grades, stages, loading: catalogLoading } = useQuestionCatalog({ withStages: true });

  const [initial, setInitial] = useState<QuestionDraft>(() =>
    question ? draftFromQuestion(question) : emptyQuestionDraft(initialType)
  );
  const [draft, setDraft] = useState<QuestionDraft>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [processingImages, setProcessingImages] = useState(0);
  const [describing, setDescribing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [skills, setSkills] = useState<CatalogSkill[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(false);

  const dirty = !leaving && isDraftDirty(initial, draft);
  useUnsavedChangesWarning(dirty);

  useEffect(() => {
    if (!draft.subjectId && !draft.gradeId) {
      setSkills([]);
      return;
    }
    let cancelled = false;
    setSkillsLoading(true);
    listSkills({ subjectId: draft.subjectId || undefined, gradeId: draft.gradeId || undefined })
      .then((list) => {
        if (!cancelled) setSkills(list);
      })
      .catch((error) => {
        if (cancelled) return;
        setSkills([]);
        toast.error(normalizeApiError(error, "Não foi possível carregar as habilidades.").message, {
          id: "ica-skills-error",
        });
      })
      .finally(() => {
        if (!cancelled) setSkillsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [draft.subjectId, draft.gradeId]);

  const patch = useCallback((changes: Partial<QuestionDraft>, clear: QuestionField[] = []) => {
    setDraft((prev) => ({ ...prev, ...changes }));
    if (clear.length) {
      setErrors((prev) => {
        const next = { ...prev };
        clear.forEach((field) => delete next[field]);
        return next;
      });
    }
  }, []);

  function flipDictation(field: "title" | "statement" | "support" | "text") {
    patch({ dictation: { ...draft.dictation, [field]: !draft.dictation[field] } });
  }

  function flipStatementImage(index: number) {
    const images = draft.dictation.images.includes(index)
      ? draft.dictation.images.filter((current) => current !== index)
      : [...draft.dictation.images, index].sort((left, right) => left - right);
    patch({ dictation: { ...draft.dictation, images } });
  }

  function applyStatementHtml(html: string) {
    const images = extractImageSources(html);
    setDraft((prev) => ({
      ...prev,
      statementHtml: html,
      text: htmlToPlainText(html),
      statementImages: images,
      imageDescription: images.join("\n") === prev.statementImages.join("\n") ? prev.imageDescription : "",
      dictation: {
        ...prev.dictation,
        images: remapImageMarks(prev.statementImages, images, prev.dictation.images),
      },
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.text;
      delete next.statementImages;
      return next;
    });
  }

  function removeStatementImage(index: number) {
    applyStatementHtml(htmlWithoutImage(draft.statementHtml, index));
  }

  function focusField(field: QuestionField) {
    const root = formRef.current;
    if (!root) return;
    const target =
      root.querySelector<HTMLElement>(`[data-field="${field}"] :is(input, textarea, button[role="combobox"], button[role="radio"])`) ??
      root.querySelector<HTMLElement>(`[data-field="${field}"]`);
    target?.scrollIntoView({ block: "center", behavior: "smooth" });
    target?.focus({ preventScroll: true });
  }

  function trackImageProcessing(processing: boolean) {
    setProcessingImages((count) => Math.max(0, count + (processing ? 1 : -1)));
  }

  async function submit() {
    if (saving) return;
    if (processingImages > 0) {
      toast.error("Aguarde o processamento da imagem.");
      return;
    }
    const validation = validateQuestionDraft(draft);
    if (validation.length) {
      const next: FieldErrors = {};
      validation.forEach((error) => {
        if (!next[error.field]) next[error.field] = error.message;
      });
      setErrors(next);
      toast.error(validation[0].message);
      focusField(validation[0].field.startsWith("option-") ? "options" : validation[0].field);
      return;
    }
    setErrors({});

    setSaving(true);
    try {
      if (mode === "create") {
        await createBankQuestion(buildCreatePayload(draft));
        toast.success("Questão criada.");
        setLeaving(true);
        router.push(ROUTES.ica.questoes.root);
        return;
      }

      if (!question) return;
      const payload = buildUpdatePayload(initial, draft);
      if (Object.keys(payload).length === 0) {
        toast.success("Questão salva.");
        return;
      }
      const saved = await updateBankQuestion(question.id, payload);
      const next = draftFromQuestion(saved);
      setInitial(next);
      setDraft(next);
      onSaved?.(saved);
      toast.success("Questão atualizada.");
    } catch (error) {
      toast.error(normalizeQuestionSaveError(error).message);
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void submit();
    }
  }

  async function describeImage() {
    if (describing || saving) return;
    const unsavedImage = draft.statementImages.some((src) => isDataImageUrl(src));
    setDescribing(true);
    try {
      if (unsavedImage) {
        const formattedText = toStoredQuestionHtml(draft.statementHtml);
        const preview = await previewQuestionImage(formattedText);
        patch({ imageDescription: preview.imageDescription?.trim() ?? "" });
        toast.success(
          preview.imageDescription?.trim()
            ? `Descrição: ${preview.imageDescription.trim()}. Salve a questão para gravar.`
            : "Descrição gerada. Salve a questão para gravar."
        );
        return;
      }
      if (!question) return;
      const saved = await describeQuestionImage(question.id);
      const described = questionImageDescription(saved);
      setInitial((current) => ({ ...current, imageDescription: described }));
      setDraft((current) => ({ ...current, imageDescription: described }));
      onSaved?.(saved);
      toast.success(described ? `Descrição gravada: ${described}` : "Descrição gravada.");
    } catch (error) {
      toast.error(normalizeApiError(error, "Não foi possível descrever a figura.").message);
    } finally {
      setDescribing(false);
    }
  }

  function handleCancel() {
    if (dirty && !window.confirm("Há alterações não salvas. Deseja sair mesmo assim?")) return;
    setLeaving(true);
    router.push(ROUTES.ica.questoes.root);
  }

  const skillOptions = useMemo(() => {
    if (!draft.skillId || skills.some((skill) => skill.id === draft.skillId)) return skills;
    return [
      {
        id: draft.skillId,
        code: "",
        description: "Habilidade não catalogada",
        subjectId: null,
        gradeIds: [],
      },
      ...skills,
    ];
  }, [draft.skillId, skills]);

  const preview: QuestionPreviewModel = useMemo(() => {
    const skill = skillOptions.find((item) => item.id === draft.skillId);
    const value = Number(draft.value.replace(",", "."));
    const skillLabel = skill
      ? skill.code || (skill.description && skill.description !== "Habilidade não catalogada")
        ? formatSkillLabel(skill)
        : "Habilidade não catalogada"
      : draft.skillId
        ? "Habilidade não catalogada"
        : null;
    return {
      type: draft.type,
      title: draft.title,
      dictationMarks: draft.dictation,
      stimulus: draft.type === "dictation" ? draft.stimulus : null,
      dictatedWord: draft.type === "dictation" ? draft.dictatedWord.trim() || null : null,
      imageDescription: draft.type === "dictation" ? draft.imageDescription.trim() || null : null,
      text: draft.text,
      formattedText: draft.statementHtml,
      secondStatement: draft.secondStatement,
      formattedSolution: draft.solution.trim() ? buildQuestionHtml(draft.solution) : "",
      options: (draft.type === "multipleChoice" ? draft.options : []).map((option, index) => ({
        key: option.key,
        letter: optionLetter(index),
        text: option.text,
        imageSrc: optionImageSrc(option.image),
        isCorrect: option.isCorrect,
      })),
      value: Number.isFinite(value) ? value : null,
      difficulty: draft.difficulty || null,
      subjectName: subjects.find((subject) => subject.id === draft.subjectId)?.name ?? null,
      gradeName: grades.find((grade) => grade.id === draft.gradeId)?.name ?? null,
      skillLabel,
    };
  }, [draft, grades, skillOptions, subjects]);

  const optionErrors = useMemo(() => {
    const map: Record<number, string> = {};
    Object.entries(errors).forEach(([field, message]) => {
      const match = /^option-(\d+)$/.exec(field);
      if (match && message) map[Number(match[1])] = message;
    });
    return map;
  }, [errors]);

  const isCreate = mode === "create";
  const busy = saving || describing || processingImages > 0;
  const imageDictation = draft.type === "dictation" && draft.stimulus === "image";
  const hasUnsavedImage = draft.statementImages.some((src) => isDataImageUrl(src));

  return (
    <div ref={formRef}>
      <FormPage
        brand={ICA_BRAND}
        title={isCreate ? "Nova questão" : "Editar questão"}
        description={TYPE_DESCRIPTION[draft.type]}
        icon={isCreate ? FilePlus2 : Pencil}
        backHref={ROUTES.ica.questoes.root}
        onCancel={handleCancel}
        onSubmit={handleSubmit}
        onFormKeyDown={handleKeyDown}
        submitLabel={isCreate ? "Criar questão" : "Salvar alterações"}
        submitting={saving}
        submitDisabled={(!isCreate && !dirty) || processingImages > 0}
        bare
        asideSize="wide"
        notice={
          question ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <OriginBadge origin={question.origin} />
              <ScopeBadge scope={question.scopeType} />
              {question.createdBy?.name ? <span>Criada por {question.createdBy.name}</span> : null}
            </div>
          ) : null
        }
        aside={
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Pré-visualização</CardTitle>
              <CardDescription>Folha impressa da prova e resumo com o gabarito.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="folha">
                <TabsList aria-label="Tipo de pré-visualização">
                  <TabsTrigger value="folha">Folha impressa</TabsTrigger>
                  <TabsTrigger value="gabarito">Resumo com gabarito</TabsTrigger>
                </TabsList>
                <TabsContent value="folha">
                  <QuestionPrintPreview draft={draft} questionId={question?.id} />
                </TabsContent>
                <TabsContent value="gabarito">
                  <QuestionPreview question={preview} />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        }
      >
        <Card data-field="type">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Tipo de questão *</CardTitle>
          </CardHeader>
          <CardContent>
            <div role="radiogroup" aria-label="Tipo de questão" className="grid gap-2 sm:grid-cols-3">
              {ICA_QUESTION_TYPES.map((type) => {
                const selected = draft.type === type;
                return (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={busy}
                    onClick={() => patch({ type }, ["type", "stimulus", "dictatedWord", "statementImages", "options"])}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors duration-200",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected ? "border-brand-highlight bg-brand-highlight/5" : "hover:bg-muted/50"
                    )}
                  >
                    <p className="text-sm font-semibold">{QUESTION_TYPE_LABEL[type]}</p>
                    <p className="text-xs text-muted-foreground">{QUESTION_TYPE_HINT[type]}</p>
                  </button>
                );
              })}
            </div>
            {!isCreate && question && draft.type !== initial.type ? (
              <p className="mt-3 text-xs text-amber-800">
                Ao salvar, o tipo muda de {QUESTION_TYPE_LABEL[initial.type].toLowerCase()} para{" "}
                {QUESTION_TYPE_LABEL[draft.type].toLowerCase()}.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{draft.type === "text_production" ? "Comando de produção" : "Enunciado"}</CardTitle>
            <CardDescription>
              Use o botão ao lado de cada parte para marcar o que o aplicador deve ler em voz alta.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end gap-2" data-field="title">
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="questao-nome">Nome da questão *</Label>
                <Input
                  id="questao-nome"
                  value={draft.title}
                  maxLength={255}
                  onChange={(event) => patch({ title: event.target.value }, ["title"])}
                  placeholder="Ex.: Palavras com a letra B"
                  aria-invalid={Boolean(errors.title)}
                  disabled={busy}
                />
                <FieldError message={errors.title} />
              </div>
              <DictationMarkButton
                active={draft.dictation.title}
                label="o nome da questão"
                disabled={busy}
                onClick={() => flipDictation("title")}
              />
            </div>
            <div className="space-y-2" data-field="text">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="questao-enunciado">Enunciado *</Label>
                <div className="flex items-center gap-1.5">
                  <DictationMarkButton
                    active={draft.dictation.statement}
                    label="o enunciado"
                    disabled={busy}
                    onClick={() => flipDictation("statement")}
                  />
                  <DictationMarkButton
                    active={draft.dictation.text === true}
                    label="Texto"
                    disabled={busy}
                    onClick={() => flipDictation("text")}
                    withLabel
                    hint="O aplicador lê o texto em voz alta"
                  />
                </div>
              </div>
              <StatementEditor
                id="questao-enunciado"
                value={draft.statementHtml}
                onChange={applyStatementHtml}
                placeholder={
                  draft.type === "dictation"
                    ? "Ex.: Escreva a palavra que a professora vai ditar."
                    : draft.type === "text_production"
                      ? "Ex.: Escreva um bilhete para um colega convidando-o para a festa da escola."
                      : "Ex.: Qual palavra começa com a mesma letra de BOLA?"
                }
                invalid={Boolean(errors.text)}
                disabled={busy}
                maxImages={MAX_STATEMENT_IMAGES}
                onImageError={(message) => toast.error(message)}
                onProcessingChange={trackImageProcessing}
              />
              <FieldError message={errors.text} />
            </div>

            <div className="space-y-2" data-field="statementImages">
              {draft.statementImages.length ? (
                <ul className="flex flex-wrap gap-3">
                  {draft.statementImages.map((src, index) => {
                    const resolved = resolveQuestionAssetUrl(src);
                    return (
                      <li key={`${index}-${src.slice(0, 32)}`} className="flex items-start gap-2 animate-in fade-in-0 zoom-in-95 duration-200">
                        <div className="relative">
                        {resolved ? (
                          // eslint-disable-next-line @next/next/no-img-element -- data-URL local ou imagem do backend via /api
                          <img src={resolved} alt={`Imagem ${index + 1} do enunciado`} className="h-24 rounded-lg border object-contain" />
                        ) : null}
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="absolute -right-2 -top-2 h-7 w-7 rounded-full bg-background"
                          onClick={() => removeStatementImage(index)}
                          disabled={busy}
                          aria-label={`Remover imagem ${index + 1} do enunciado`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                        </div>
                        <DictationMarkButton
                          active={draft.dictation.images.includes(index)}
                          label={`a imagem ${index + 1}`}
                          disabled={busy}
                          onClick={() => flipStatementImage(index)}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : imageDictation ? (
                <p className="text-xs text-muted-foreground">Insira a figura no enunciado. Ela sai só na prova do aplicador.</p>
              ) : null}
              <FieldError message={errors.statementImages} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="questao-apoio">Texto de apoio</Label>
                <DictationMarkButton
                  active={draft.dictation.support}
                  label="o texto de apoio"
                  disabled={busy}
                  onClick={() => flipDictation("support")}
                />
              </div>
              <Textarea
                id="questao-apoio"
                value={draft.secondStatement}
                onChange={(event) => patch({ secondStatement: event.target.value })}
                placeholder="Opcional (ex.: trecho para leitura antes da pergunta)"
                className="min-h-[70px]"
                disabled={busy}
              />
            </div>
          </CardContent>
        </Card>

        {draft.type === "dictation" ? (
          <Card data-field="stimulus">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Como o aluno escreve *</CardTitle>
              <CardDescription>
                Palavra e figura saem só na prova do aplicador. A descrição da figura não aparece na prova impressa.
              </CardDescription>
            </CardHeader>
            <CardContent role="radiogroup" aria-label="Como o aluno escreve" className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  { value: "word" as const, title: "Palavra falada", hint: "O aplicador dita. O aluno escreve nas linhas da prova." },
                  { value: "image" as const, title: "Figura", hint: "O aluno nomeia a foto. A descrição é gerada depois." },
                ]
              ).map((option) => {
                const selected = draft.stimulus === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={busy}
                    onClick={() => patch({ stimulus: option.value }, ["stimulus", "dictatedWord", "statementImages"])}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors duration-200",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected ? "border-brand-highlight bg-brand-highlight/5" : "hover:bg-muted/50"
                    )}
                  >
                    <p className="text-sm font-semibold">{option.title}</p>
                    <p className="text-xs text-muted-foreground">{option.hint}</p>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        ) : null}

        {draft.type === "dictation" && draft.stimulus === "word" ? (
          <Card data-field="dictatedWord">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Palavra ditada *</CardTitle>
              <CardDescription>Uma única palavra, sem espaços.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Input
                id="questao-palavra"
                aria-label="Palavra ditada"
                value={draft.dictatedWord}
                maxLength={DICTATED_WORD_MAX_LENGTH}
                onChange={(event) => patch({ dictatedWord: event.target.value }, ["dictatedWord"])}
                placeholder="Ex.: borboleta"
                aria-invalid={Boolean(errors.dictatedWord)}
                disabled={busy}
                className="max-w-sm"
              />
              <FieldError message={errors.dictatedWord} />
            </CardContent>
          </Card>
        ) : null}

        {imageDictation ? (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Descrição da figura</CardTitle>
              <CardDescription>Usada na correção; não aparece na prova impressa.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {draft.imageDescription ? (
                <p className="text-sm font-medium">{draft.imageDescription}</p>
              ) : (
                <p className="text-sm text-muted-foreground">Ainda sem descrição. A prova não publica esta figura sem ela.</p>
              )}
              {hasUnsavedImage && !draft.imageDescription ? (
                <p className="text-xs text-amber-800">Descreva a foto nova antes de salvar. Sem isso, a questão fica sem descrição.</p>
              ) : null}
              {hasUnsavedImage && draft.imageDescription ? (
                <p className="text-xs text-muted-foreground">Essa descrição ainda não está na questão. Salve para gravar.</p>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={() => void describeImage()}
                disabled={busy || draft.statementImages.length === 0}
              >
                {describing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                {draft.imageDescription ? "Gerar de novo" : "Descrever a figura"}
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {draft.type === "text_production" ? (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">
              Produção escrita não tem alternativas nem gabarito. A correção é feita pelo professor.
            </AlertDescription>
          </Alert>
        ) : null}

        {draft.type === "multipleChoice" ? (
        <Card data-field="options">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Alternativas *</CardTitle>
          </CardHeader>
          <CardContent>
            <QuestionOptionsEditor
              options={draft.options}
              onChange={(options) => {
                setDraft((prev) => ({ ...prev, options }));
                setErrors((prev) => {
                  const next = { ...prev };
                  delete next.options;
                  Object.keys(next)
                    .filter((key) => key.startsWith("option-"))
                    .forEach((key) => delete next[key as QuestionField]);
                  return next;
                });
              }}
              disabled={busy}
              optionErrors={optionErrors}
              groupError={errors.options}
              dictatedOptions={draft.dictation.options}
              onProcessingChange={trackImageProcessing}
              onToggleDictation={(letter) =>
                patch({
                  dictation: {
                    ...draft.dictation,
                    options: draft.dictation.options.includes(letter)
                      ? draft.dictation.options.filter((item) => item !== letter)
                      : [...draft.dictation.options, letter].sort(),
                  },
                })
              }
            />
          </CardContent>
        </Card>
        ) : null}

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Classificação</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2" data-field="subjectId">
              <Label htmlFor="questao-disciplina">Disciplina *</Label>
              <Select
                value={draft.subjectId || undefined}
                onValueChange={(value) => patch({ subjectId: value, skillId: "" }, ["subjectId"])}
                disabled={busy || catalogLoading}
              >
                <SelectTrigger id="questao-disciplina" aria-invalid={Boolean(errors.subjectId)}>
                  <SelectValue placeholder={catalogLoading ? "Carregando..." : "Selecione a disciplina"} />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((subject) => (
                    <SelectItem key={subject.id} value={subject.id}>
                      {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={errors.subjectId} />
            </div>

            <div className="space-y-2" data-field="gradeId">
              <Label htmlFor="questao-serie">Série *</Label>
              <Select
                value={draft.gradeId || undefined}
                onValueChange={(value) => patch({ gradeId: value }, ["gradeId"])}
                disabled={busy || catalogLoading}
              >
                <SelectTrigger id="questao-serie" aria-invalid={Boolean(errors.gradeId)}>
                  <SelectValue placeholder={catalogLoading ? "Carregando..." : "Selecione a série"} />
                </SelectTrigger>
                <SelectContent>
                  {grades.map((grade) => (
                    <SelectItem key={grade.id} value={grade.id}>
                      {grade.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={errors.gradeId} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="questao-curso">Curso</Label>
              <Select
                value={draft.educationStageId || NONE}
                onValueChange={(value) => patch({ educationStageId: value === NONE ? "" : value })}
                disabled={busy || catalogLoading}
              >
                <SelectTrigger id="questao-curso">
                  <SelectValue placeholder="Opcional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Não informar</SelectItem>
                  {stages.map((stage) => (
                    <SelectItem key={stage.id} value={stage.id}>
                      {stage.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="questao-dificuldade">Dificuldade</Label>
              <Select
                value={draft.difficulty || NONE}
                onValueChange={(value) => patch({ difficulty: value === NONE ? "" : value })}
                disabled={busy}
              >
                <SelectTrigger id="questao-dificuldade">
                  <SelectValue placeholder="Opcional" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Não informar</SelectItem>
                  {QUESTION_DIFFICULTIES.map((difficulty) => (
                    <SelectItem key={difficulty} value={difficulty}>
                      {difficulty}
                    </SelectItem>
                  ))}
                  {draft.difficulty && !(QUESTION_DIFFICULTIES as string[]).includes(draft.difficulty) ? (
                    <SelectItem value={draft.difficulty}>{draft.difficulty} (valor atual)</SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="questao-habilidade">Habilidade (BNCC)</Label>
              <SkillPickerField
                id="questao-habilidade"
                skills={skillOptions}
                value={draft.skillId}
                onChange={(skillId) => patch({ skillId })}
                disabled={busy}
                loading={skillsLoading}
                lockedReason={
                  !draft.subjectId && !draft.gradeId ? "Escolha a disciplina ou a série primeiro" : null
                }
              />
              <p className="text-xs text-muted-foreground">Opcional. Usada nos resultados por habilidade.</p>
              {!skillsLoading && (draft.subjectId || draft.gradeId) && skills.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma habilidade cadastrada para esse recorte.</p>
              ) : null}
            </div>

            <div className="space-y-2" data-field="value">
              <Label htmlFor="questao-valor">Valor (pontos) *</Label>
              <Input
                id="questao-valor"
                inputMode="decimal"
                value={draft.value}
                onChange={(event) => patch({ value: event.target.value }, ["value"])}
                aria-invalid={Boolean(errors.value)}
                disabled={busy}
              />
              <FieldError message={errors.value} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="questao-topicos">Tópicos</Label>
              <Input
                id="questao-topicos"
                value={draft.topics}
                onChange={(event) => patch({ topics: event.target.value })}
                placeholder="Separe por vírgula"
                disabled={busy}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Resolução comentada</CardTitle>
            <CardDescription>Opcional. Aparece para o professor, não para o aluno.</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              id="questao-resolucao"
              aria-label="Resolução comentada"
              value={draft.solution}
              onChange={(event) => patch({ solution: event.target.value })}
              className="min-h-[90px]"
              disabled={busy}
            />
          </CardContent>
        </Card>
      </FormPage>
    </div>
  );
}
