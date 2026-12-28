import { ArrowDown, Copy, Ellipsis, Share, Smartphone, SquarePlus } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { canInstallIos, guideUrl, iosWay, safariUrl, type IosWay } from './install';
import { api } from './api';
import { useSession } from './session';
import { Button, Sheet, useToast } from './ui';

interface Step {
  text: ReactNode;
  /** Desenho do que procurar na tela do iPhone. */
  look: ReactNode;
}

/** Pedaço da tela do iPhone, com o lugar do toque em destaque. */
const Bar = ({ children }: { children: ReactNode }) => (
  <span className="ios-look bar">
    <span className="addr" />
    <i className="tap">{children}</i>
  </span>
);
const Row = ({ label, children }: { label: string; children?: ReactNode }) => (
  <span className="ios-look row-look">
    {label}
    {children}
  </span>
);

const addSteps = (dots: boolean): Step[] => [
  {
    text: (
      <>
        Role até <b>Adicionar à Tela de Início</b>.
      </>
    ),
    look: (
      <Row label="Tela de Início">
        <SquarePlus size={18} />
      </Row>
    ),
  },
  {
    text: dots ? (
      <>
        Deixe <b>Abrir como App da Web</b> ligado e toque em <b>Adicionar</b>.
      </>
    ) : (
      <>
        Toque em <b>Adicionar</b>. Pronto!
      </>
    ),
    look: (
      <span className="ios-look icon-look">
        <img src="/apple-touch-icon.png" alt="" width={44} height={44} />
      </span>
    ),
  },
];

function stepsOf({ browser, dots, ipad }: IosWay): Step[] {
  if (browser === 'meta')
    return [
      {
        text: (
          <>
            Toque nos <b>três pontinhos</b>, no canto desta janela.
          </>
        ),
        look: (
          <Bar>
            <Ellipsis size={18} />
          </Bar>
        ),
      },
      {
        text: (
          <>
            Escolha <b>Abrir no navegador</b>.
          </>
        ),
        look: <Row label="Abrir no navegador" />,
      },
    ];
  if (dots)
    return [
      {
        text: (
          <>
            Toque nos <b>três pontinhos</b>.
          </>
        ),
        look: (
          <Bar>
            <Ellipsis size={18} />
          </Bar>
        ),
      },
      {
        text: (
          <>
            Toque em <b>Compartilhar</b>.
          </>
        ),
        look: (
          <Row label="Compartilhar">
            <Share size={18} />
          </Row>
        ),
      },
      ...addSteps(dots),
    ];
  const where =
    browser === 'chrome' ? 'ao lado do endereço' : ipad ? 'no alto da tela' : 'na barra do Safari';
  return [
    {
      text: (
        <>
          Toque em <b>Compartilhar</b>, {where}.
        </>
      ),
      look: (
        <Bar>
          <Share size={18} />
        </Bar>
      ),
    },
    ...addSteps(dots),
  ];
}

/** Passo a passo do navegador em que a pessoa está, ou o caminho até o Safari (doc 05, seção 5). */
export function IosSteps() {
  const toast = useToast();
  const [way] = useState(() => iosWay());
  const [shown, setShown] = useState(false);
  const copy = () =>
    navigator.clipboard
      .writeText(guideUrl())
      .then(() => toast('Endereço copiado. Cole no Safari.', 'ok'))
      .catch(() => setShown(true));
  // Já conectado: deixa pronta a entrada do ícone. Se falhar, o app só pede para entrar.
  const { status } = useSession();
  const authed = status === 'authed';
  useEffect(() => {
    if (authed)
      void api('/auth/handoff', { method: 'POST', headers: { 'X-ND-Client': 'web' } }).catch(() => {});
  }, [authed]);
  const away = way.browser === 'meta' || way.browser === 'outro';
  return (
    <div className="stack">
      {way.browser === 'outro' ? (
        <>
          <p className="sm" style={{ margin: 0 }}>
            Falta um toque para chegar ao Safari. O jogo mostra lá os passos.
          </p>
          <a className="btn btn-primary btn-block" href={safariUrl()}>
            Abrir no Safari
          </a>
        </>
      ) : (
        <ol className="ios-steps">
          {stepsOf(way).map((s, i) => (
            <li key={i}>
              <span className="n">{i + 1}</span>
              <span className="grow">{s.text}</span>
              <span aria-hidden="true">{s.look}</span>
            </li>
          ))}
        </ol>
      )}
      {away ? null : (
        <p className="sm" style={{ margin: 0 }}>
          Não achou a opção? Abra <b>Ver mais</b> na mesma lista.
        </p>
      )}
      {away ? (
        <>
          <Button block variant="secondary" onClick={copy}>
            <Copy size={16} /> Copiar endereço
          </Button>
          <p className="sm" style={{ margin: 0 }}>
            {shown ? (
              <>
                Digite no Safari: <b className="ios-url">{location.host}</b>
              </>
            ) : (
              'Se não abrir, copie o endereço e cole no Safari.'
            )}
          </p>
        </>
      ) : null}
    </div>
  );
}

export function IosInstallSheet({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  /** Só no convite: a pessoa diz que já instalou, porque o Safari não conta ao site. */
  onDone?: () => void;
}) {
  // No iPhone, a barra do Safari fica embaixo: os pontinhos à direita, ou Compartilhar no meio.
  const [way] = useState(() => iosWay());
  const pointed = way.browser === 'safari' && !way.ipad;
  return (
    <Sheet open={open} onClose={onClose} title="Tenha o jogo no seu iPhone">
      <div className="stack">
        <p className="sm" style={{ margin: 0 }}>
          Ícone na tela, jogo em tela cheia e avisos quando algo precisa de você.
        </p>
        <IosSteps />
        {onDone ? (
          <div className="ios-end">
            <Button variant="ghost" onClick={onDone}>
              Já instalei
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Agora não
            </Button>
          </div>
        ) : null}
        {pointed ? (
          <div className={`ios-point ${way.dots ? 'right' : ''}`}>
            <span className="sm">Comece aqui embaixo</span>
            <ArrowDown size={26} aria-hidden="true" />
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}

/** Botão fixo da tela de login. */
export function IosInstallLink() {
  const [open, setOpen] = useState(false);
  if (!canInstallIos()) return null;
  return (
    <>
      <Button block variant="secondary" onClick={() => setOpen(true)}>
        <Smartphone size={16} /> Instalar no iPhone
      </Button>
      <IosInstallSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
