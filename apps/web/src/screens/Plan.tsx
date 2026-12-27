import { Check, ChevronRight, Gift, Lock, Users, Zap } from 'lucide-react';
import { useState } from 'react';
import { api, ApiError } from '../api';
import { PlanIcon } from '../planIcons';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { refreshToday, useToday, type PlanData } from '../today';
import { Button, Card, Sheet, Spinner, useToast } from '../ui';
import { Act, Stat } from '../ui/Hint';
import { Art, type ArtId } from '../ui/Art';
import { NextStep } from '../ui/NextStep';
import { buzz, play } from '../sound';
import { celebrate } from '../ui/celebrate';

const parcels = (n: number) => `${n} parcela${n === 1 ? '' : 's'}`;

const AREA_ART: Record<string, ArtId> = {
  estudo: 'escola',
  jogo: 'museu',
  economia: 'fabrica',
  trabalho: 'ciencia',
  nacao: 'frente',
  convivio: 'praca',
};

/** Próximo passo do servidor no formato do cartão. */
export const stepOf = (p: PlanData) => ({
  ...p.next,
  icon: <PlanIcon id={p.next.icon} />,
  run: () => navigate(p.next.route),
});

/** Bolinhas do plano no Início: uma por área que falta para fechar o dia. */
export function PlanStrip({ plan }: { plan: PlanData }) {
  const { daily } = plan;
  return (
    <button
      className="plan-strip"
      aria-label={`Plano do dia: ${daily.done} de ${daily.need} áreas${daily.claimed ? ', prêmio recebido' : ''}`}
      onClick={() => navigate('/plano')}
    >
      <span className="grow">Plano do dia</span>
      {Array.from({ length: daily.need }, (_, i) => (
        <span key={i} className={`plan-dot ${i < daily.done ? 'on' : ''}`} />
      ))}
      <span className={`plan-gift ${daily.claimed ? 'on' : ''}`}>
        <Gift size={18} />
      </span>
    </button>
  );
}

/** Início de quem ainda está nos primeiros passos: a próxima ação grande e o caminho inteiro à vista (doc 50). */
export function FirstSteps({ plan, extra, onMore }: { plan: PlanData; extra: number; onMore: () => void }) {
  const { steps } = plan.journey;
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="first-steps">
      <NextStep step={stepOf(plan)} />
      <div className="between">
        <button className="linkish" onClick={() => navigate('/plano')}>
          Primeiros passos: {done} de {steps.length}
        </button>
        {extra ? (
          <button className="linkish" onClick={onMore}>
            Mais {extra} para hoje
          </button>
        ) : null}
      </div>
      <div className="trail" aria-hidden>
        {steps.map((s) => (
          <i key={s.id} className={s.done ? 'on' : ''} />
        ))}
      </div>
    </section>
  );
}

/** Plano do dia e primeiros passos (doc 34). O servidor confere tudo; aqui só se mostra e se recebe. */
export function Plan() {
  const plan = useToday('/plano')?.plan;
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<{ units: number; title: string } | null>(null);

  const claim = async (path: string, title: string) => {
    setBusy(true);
    try {
      const r = await api<{ units: number }>(path, { body: {} });
      setGot({ units: r.units, title });
      play('bau');
      buzz([20, 60, 40]);
      celebrate();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível receber', 'danger');
    } finally {
      await refreshToday();
      setBusy(false);
    }
  };

  const { daily, journey } = plan ?? {};
  const left = daily ? Math.max(0, daily.need - daily.done) : 0;
  const current = journey?.steps.findIndex((s) => !s.done) ?? -1;
  return (
    <>
      <TopBar title="Plano do dia" back />
      <main className="page">
        {!plan || !daily || !journey ? (
          <Spinner />
        ) : (
          <>
            <div>
              <h2 className="title">
                {left > 0
                  ? `${left === 1 ? 'Falta uma área' : `Faltam ${left} áreas`} para fechar o dia`
                  : daily.claimed
                    ? 'Dia completo'
                    : 'Dia completo. Receba o prêmio'}
              </h2>
              <p className="muted" style={{ margin: '6px 0 0' }}>
                {left > 0 ? 'Faça na ordem que quiser.' : 'Um plano novo começa à meia-noite.'}
              </p>
            </div>
            {plan.next.route !== '/plano' ? <NextStep step={stepOf(plan)} /> : null}
            <div>
              <div className="plan-grid">
                {daily.areas.map((a) => (
                  <Act
                    key={a.id}
                    className={`plan-area ${a.done ? 'done' : ''} ${a.locked ? 'locked' : ''}`}
                    info={{
                      icon: <PlanIcon id={a.icon} />,
                      title: a.title,
                      text: a.locked ?? a.description,
                      rows: a.done ? [{ icon: <Check />, label: 'Hoje', value: 'Feito' }] : undefined,
                      action: { label: a.locked ? 'Ver carreiras' : 'Ir', run: () => navigate(a.route) },
                    }}
                  >
                    <Art id={AREA_ART[a.id] ?? 'praca'} height={76} />
                    <span>
                      <span>
                        {a.title}
                        <small>{a.done ? 'Feito hoje' : a.short}</small>
                      </span>
                      {a.done ? <Check size={20} aria-label="Feito" /> : a.locked ? <Lock size={17} /> : null}
                    </span>
                  </Act>
                ))}
              </div>
              <div className="plan-foot">
                <Stat
                  icon={<Zap />}
                  label="Prêmio do dia"
                  value={`+${daily.units}`}
                  text={`${parcels(daily.units)} de acelerador universal: encurta obra, produção ou pesquisa. Um plano novo começa à meia-noite.`}
                />
                <Button
                  style={{ flex: 1 }}
                  disabled={busy || daily.claimed || daily.done < daily.need}
                  onClick={() => void claim('/plan/daily', 'Dia completo')}
                >
                  {daily.claimed
                    ? 'Recebido'
                    : daily.done < daily.need
                      ? `${daily.done} de ${daily.need}`
                      : 'Receber'}
                </Button>
              </div>
            </div>
            <div className="list">
              <button className="it" onClick={() => navigate('/esquadrao')}>
                <Users size={22} color="var(--muted)" />
                <span className="grow">
                  <span className="h">Meu esquadrão</span>
                  <span className="sm" style={{ display: 'block' }}>
                    Seu dia completo soma na meta da semana
                  </span>
                </span>
                <ChevronRight size={18} color="var(--muted)" />
              </button>
            </div>
            {!journey.claimed ? (
              <Card
                title={`Primeiros passos: ${journey.steps.filter((s) => s.done).length} de ${journey.steps.length}`}
              >
                <div className="plan-path">
                  {journey.steps.map((s, i) => (
                    <Act
                      key={s.id}
                      className={`plan-step ${s.done ? 'done' : i === current ? 'now' : ''}`}
                      info={{
                        icon: <PlanIcon id={s.icon} />,
                        title: s.title,
                        text: s.description,
                        action: s.done ? undefined : { label: 'Ir', run: () => navigate(s.route) },
                      }}
                    >
                      <span className="plan-ico">
                        {s.done ? <Check size={20} /> : <PlanIcon id={s.icon} size={20} />}
                      </span>
                      <span>{s.title}</span>
                    </Act>
                  ))}
                </div>
                <div className="plan-foot">
                  <Stat
                    icon={<Zap />}
                    label="Prêmio dos primeiros passos"
                    value={`+${journey.units}`}
                    text={`${parcels(journey.units)} de acelerador universal, uma vez. Um passo por dia é um bom ritmo, mas não há prazo.`}
                  />
                  <Button
                    style={{ flex: 1 }}
                    disabled={busy || !journey.complete}
                    onClick={() => void claim('/plan/journey', 'Primeiros passos concluídos')}
                  >
                    Receber
                  </Button>
                </div>
              </Card>
            ) : null}
          </>
        )}
      </main>
      <Sheet open={!!got} onClose={() => setGot(null)}>
        {got ? (
          <div className="hint">
            <span className="hint-ico won">
              <Gift />
            </span>
            <h2>{got.title}</h2>
            <p>
              Você recebeu {parcels(got.units)} de acelerador universal. Use para encurtar uma obra, uma
              produção ou uma pesquisa.
            </p>
            <div className="hint-btns">
              <Button variant="ghost" onClick={() => setGot(null)}>
                Continuar
              </Button>
              <Button onClick={() => navigate('/mundo')}>Usar no Mundo</Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
