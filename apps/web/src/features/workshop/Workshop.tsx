import { useEffect, useRef, useState } from 'react';
import type { Game } from '../../lib/game.ts';
import { isSilent, setSilent } from '../../lib/sound.ts';
import { robotSays } from '../../lib/words.ts';
import { Robot } from '../../parts/Robot.tsx';
import { Stage } from '../play/Stage.tsx';
import { DrawOn } from './DrawOn.tsx';
import { Kinds } from './Kinds.tsx';
import { Share } from './Share.tsx';
import { Things } from './Things.tsx';
import { useWorkshop } from './useWorkshop.ts';
import styles from './Workshop.module.css';

type Doing = 'look' | 'play' | 'watch' | 'draw';

interface Props {
  start: Game;
  draw?: boolean;
  onHome: () => void;
  /** Only for photos: to say again where the sheet is. */
  onCorners?: () => void;
}

export function Workshop({ start, draw = false, onHome, onCorners }: Props) {
  const { game, reading, rename, changeKind, addLines, drawn } = useWorkshop(start);
  const [doing, setDoing] = useState<Doing>(draw ? 'draw' : 'look');
  const [chosen, setChosen] = useState<number>();
  const { level, judged } = game;
  const piece = chosen === undefined ? undefined : level.pieces[chosen];
  const trial = judged?.trial;

  useEffect(() => {
    document.title = `${game.name || 'Your game'} | Draw a Game`;
  }, [game.name]);

  if (doing === 'play' || doing === 'watch') {
    return (
      <Playing
        game={game}
        watch={doing === 'watch'}
        onStop={() => setDoing('look')}
        onPlay={() => setDoing('play')}
      />
    );
  }

  return (
    <main className={styles.workshop}>
      <header className={styles.top}>
        <button type="button" className="link" onClick={onHome}>
          Back to the start
        </button>
        <h1 className="hidden">{game.name || 'Your game'}</h1>
        <label className={styles.name}>
          <span className="hidden">Name of the game</span>
          <input
            value={game.name}
            maxLength={40}
            placeholder="Give it a name"
            autoComplete="off"
            onChange={(event) => rename(event.target.value)}
          />
        </label>
      </header>
      {doing === 'draw' ? (
        <DrawOn
          sheet={game.sheet}
          busy={reading}
          onCancel={level.pieces.length ? () => setDoing('look') : undefined}
          onDone={async (sheet) => {
            await drawn(sheet);
            setChosen(undefined);
            setDoing('look');
          }}
        />
      ) : (
        <div className={styles.table}>
          <Stage game={game} mode="still" lines={judged?.lines}>
            <Things level={level} chosen={chosen} onChoose={setChosen} />
          </Stage>
          <div className={styles.side}>
            {piece && chosen !== undefined ? (
              <Kinds
                piece={piece}
                onChange={(kind) => changeKind(chosen, kind)}
                onClose={() => setChosen(undefined)}
              />
            ) : (
              <>
                <Robot mood={!trial ? 'busy' : trial.can ? 'happy' : 'stuck'}>
                  {judged && trial
                    ? robotSays(trial, judged.tune, judged.lines.length, level)
                    : 'Let me try it first.'}
                </Robot>
                <div className="row">
                  <button
                    type="button"
                    className="button strong"
                    disabled={!judged || level.pieces.length === 0}
                    onClick={() => setDoing('play')}
                  >
                    Play
                  </button>
                  {trial?.can && (
                    <button type="button" className="button" onClick={() => setDoing('watch')}>
                      Watch the robot
                    </button>
                  )}
                  {judged && judged.lines.length > 0 && (
                    <button type="button" className="button" onClick={addLines}>
                      {judged.lines.length === 1 ? 'Draw it for me' : 'Draw them for me'}
                    </button>
                  )}
                  <button type="button" className="button" onClick={() => setDoing('draw')}>
                    Draw on it
                  </button>
                </div>
                <p>Tap a thing on the sheet to change what it does.</p>
                {onCorners && (
                  <button type="button" className={`link ${styles.corners}`} onClick={onCorners}>
                    The sheet is cut wrongly
                  </button>
                )}
                {judged && level.pieces.length > 0 && <Share game={game} />}
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

interface PlayingProps {
  game: Game;
  watch: boolean;
  onStop: () => void;
  onPlay: () => void;
}

function Playing({ game, watch, onStop, onPlay }: PlayingProps) {
  const [round, setRound] = useState(0);
  const [over, setOver] = useState(false);
  const [race, setRace] = useState(false);
  const [silent, setQuiet] = useState(isSilent);
  const stop = useRef<HTMLButtonElement>(null);
  const can = game.judged?.trial.can;

  useEffect(() => {
    scrollTo(0, 0);
    stop.current?.focus({ preventScroll: true });
  }, []);

  const again = () => {
    setOver(false);
    setRound(round + 1);
  };
  return (
    <main className={styles.playing}>
      <h1 className="hidden">{game.name || 'Your game'}</h1>
      <div className="row">
        <button ref={stop} type="button" className="button" onClick={onStop}>
          Stop
        </button>
        {(over || !watch) && (
          <button type="button" className={`button ${over ? 'strong' : ''}`} onClick={again}>
            {over ? 'Again' : 'Start again'}
          </button>
        )}
        {watch && (
          <button type="button" className="button" onClick={onPlay}>
            Now I play
          </button>
        )}
        {!watch && can && (
          <label className={styles.check}>
            <input type="checkbox" checked={race} onChange={() => setRace(!race)} />
            Race the robot
          </label>
        )}
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!silent}
            onChange={() => {
              setSilent(!silent);
              setQuiet(!silent);
            }}
          />
          Sound
        </label>
        {!watch && <p className={styles.keys}>Arrow keys to walk, space or arrow up to jump</p>}
      </div>
      <Stage
        key={round}
        game={game}
        mode={watch ? 'watch' : 'play'}
        race={race}
        onEnd={() => setOver(true)}
      />
    </main>
  );
}
