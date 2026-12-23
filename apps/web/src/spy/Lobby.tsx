import { ROOM_MAX_PLAYERS, ROOM_MIN_PLAYERS, SEAT_COLORS, startBlock } from '@nd/shared';
import {
  Check,
  Copy,
  Crown,
  Megaphone,
  Minus,
  MoreHorizontal,
  Plus,
  Share2,
  Shirt,
  SlidersHorizontal,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { TopBar } from '../shell';
import { Button, Pill, useToast } from '../ui';
import { Act } from '../ui/Hint';
import type { RoomConnection, RoomState } from './connection';
import { GroupCallSheet, RulesSheet } from './sheets';
import { setSound, useSound } from './sound';

/** Sala de espera: a chave, quem chegou e as regras. */
export function Lobby({
  room,
  lost,
  send,
  onLeave,
  url,
  right,
  extras,
  onPerson,
  onLook,
  canCall,
}: {
  room: RoomState;
  lost: boolean;
  send: RoomConnection['send'];
  onLeave: () => void;
  url: string;
  right: ReactNode;
  extras: ReactNode;
  onPerson: (seat: number) => void;
  /** Só para cidadãos: quem veio por link de teste não tem aparência guardada. */
  onLook?: () => void;
  /** Pode convocar no grupo do WhatsApp. */
  canCall: boolean;
}) {
  const toast = useToast();
  const [rules, setRules] = useState(false);
  const [calling, setCalling] = useState(false);
  const sound = useSound();
  const hosting = room.you === room.host;
  const me = room.players.find((p) => p.seat === room.you);
  const blocked = startBlock(room.players, room.host);
  const copy = () =>
    navigator.clipboard
      .writeText(room.code)
      .then(() => toast('Chave copiada', 'ok'))
      .catch(() => toast('Não foi possível copiar', 'danger'));
  const invite = `Entre na minha sala de Infiltrados com a chave ${room.code}: ${url}`;
  return (
    <>
      <TopBar title="Sala de espera" back={onLeave} right={right} />
      <main className="page">
        {lost ? (
          <div className="spy-lost" role="status">
            <WifiOff size={18} /> Conexão perdida. Voltando para o seu lugar…
          </div>
        ) : null}
        <section className="spy-key">
          <div className="sm">Chave da sala</div>
          <div className="spy-code" aria-label={`Chave ${room.code.split('').join(' ')}`}>
            {room.code}
          </div>
          <div className="spy-share">
            <Button variant="secondary" onClick={copy}>
              <Copy size={18} /> Copiar
            </Button>
            <a
              className="btn btn-secondary"
              href={`https://wa.me/?text=${encodeURIComponent(invite)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Share2 size={18} /> WhatsApp
            </a>
          </div>
          {canCall ? (
            <Button block variant="ghost" onClick={() => setCalling(true)}>
              <Megaphone size={18} /> Chamar no grupo
            </Button>
          ) : null}
        </section>

        <div className="spy-tools">
          <button onClick={() => setRules(true)}>
            <SlidersHorizontal size={20} /> Regras
          </button>
          {onLook ? (
            <button onClick={onLook}>
              <Shirt size={20} /> Visual
            </button>
          ) : null}
          <button aria-pressed={sound} onClick={() => setSound(!sound)}>
            {sound ? <Volume2 size={20} /> : <VolumeX size={20} />} Som
          </button>
        </div>
        {hosting && !me?.test ? (
          <button
            className="spy-open"
            role="switch"
            aria-checked={room.rules.open}
            onClick={() => send({ t: 'regras', rules: { open: !room.rules.open } })}
          >
            <span className="grow">
              <span className="h">Sala aberta</span>
              <span className="sm">
                {room.rules.open ? 'Aparece na lista: qualquer cidadão entra' : 'Só entra quem tem a chave'}
              </span>
            </span>
            <i />
          </button>
        ) : room.rules.open ? (
          <p className="sm spy-note">Sala aberta: qualquer cidadão pode entrar.</p>
        ) : null}

        <div className="between">
          <h2 className="spy-count">
            <Users size={20} /> {room.players.length} de {room.size}
          </h2>
          {hosting ? (
            <div className="spy-size" role="group" aria-label="Lugares da sala">
              <button
                className="iconbtn"
                aria-label="Menos lugares"
                disabled={room.size <= Math.max(ROOM_MIN_PLAYERS, room.players.length)}
                onClick={() => send({ t: 'regras', size: room.size - 1 })}
              >
                <Minus size={18} />
              </button>
              <button
                className="iconbtn"
                aria-label="Mais lugares"
                disabled={room.size >= ROOM_MAX_PLAYERS}
                onClick={() => send({ t: 'regras', size: room.size + 1 })}
              >
                <Plus size={18} />
              </button>
            </div>
          ) : null}
        </div>
        <div className="list">
          {room.players.map((p) => (
            <div className={`it ${p.online ? '' : 'spy-off'}`} key={p.seat}>
              <span className="spy-seat" style={{ background: SEAT_COLORS[p.seat - 1] }}>
                {p.seat}
              </span>
              <span className="grow">
                <span className="h">
                  {p.nickname}
                  {p.seat === room.you ? ' (você)' : ''}
                </span>
                <span className="sm" style={{ display: 'block' }}>
                  {!p.online
                    ? 'Reconectando'
                    : p.seat === room.host
                      ? 'Criou a sala'
                      : p.ready
                        ? 'Pronto'
                        : 'Esperando'}
                </span>
              </span>
              {p.test ? <Pill tone="muted">Teste</Pill> : null}
              {p.seat === room.host ? <Crown size={18} aria-label="Criou a sala" /> : null}
              {p.ready && p.online && p.seat !== room.host ? (
                <Check size={20} color="var(--ok)" aria-hidden />
              ) : null}
              {p.seat !== room.you ? (
                <button
                  className="iconbtn"
                  aria-label={`Opções de ${p.nickname}`}
                  onClick={() => onPerson(p.seat)}
                >
                  <MoreHorizontal size={18} />
                </button>
              ) : null}
              {hosting && p.seat !== room.you ? (
                <Act
                  className="iconbtn"
                  info={{
                    icon: <UserMinus />,
                    title: `Retirar ${p.nickname}`,
                    text: 'A pessoa sai agora e não volta a esta sala.',
                    action: {
                      label: 'Retirar',
                      danger: true,
                      run: () => send({ t: 'retirar', seat: p.seat }),
                    },
                  }}
                >
                  <UserMinus size={16} />
                </Act>
              ) : null}
            </div>
          ))}
        </div>
        {hosting ? (
          <Button block disabled={lost || !!blocked} onClick={() => send({ t: 'comecar' })}>
            Começar a partida
          </Button>
        ) : (
          <Button
            block
            variant={me?.ready ? 'secondary' : 'primary'}
            disabled={lost}
            onClick={() => send({ t: 'pronto', on: !me?.ready })}
          >
            {me?.ready ? 'Não estou pronto' : 'Estou pronto'}
          </Button>
        )}
        <p className="sm spy-note">
          {hosting && blocked ? `${blocked}. ` : ''}A partida é na horizontal e dura uns 5 minutos.{' '}
          {room.players.some((p) => p.test) ? 'Com jogador de teste, não há prêmio.' : ''}
        </p>
        {extras}
      </main>
      <RulesSheet
        open={rules}
        onClose={() => setRules(false)}
        rules={room.rules}
        editable={hosting && !lost}
        onChange={(r) => send({ t: 'regras', rules: r })}
      />
      <GroupCallSheet
        open={calling}
        onClose={() => setCalling(false)}
        text={`Vai começar uma partida de Infiltrados! Entre com a chave ${room.code}: ${url}`}
      />
    </>
  );
}
