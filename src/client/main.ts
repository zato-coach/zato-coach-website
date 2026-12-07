import { BrandMark } from '../lib/BrandMark.ts';
import { Comet } from '../lib/Comet.ts';
import { LapTrack } from '../lib/LapTrack.ts';
import { AutoMotion } from './AutoMotion.ts';
import { Calm } from './Calm.ts';
import { ChartTips } from './ChartTips.ts';
import { CometPath } from './CometPath.ts';
import { CopyButtons } from './CopyButtons.ts';
import { FolderTree } from './FolderTree.ts';
import { HeaderTone } from './HeaderTone.ts';
import { HeadlineRotor } from './HeadlineRotor.ts';
import { KeyboardUse } from './KeyboardUse.ts';
import { LapCarry } from './LapCarry.ts';
import { LoopStage } from './LoopStage.ts';
import { OpenTarget } from './OpenTarget.ts';
import { OpeningLap } from './OpeningLap.ts';
import { RestoredPlace } from './RestoredPlace.ts';
import { ScopeWheel } from './ScopeWheel.ts';
import { StateStage } from './StateStage.ts';

const openingLapMilliseconds = 1500;
const headlineTermMilliseconds = 2720;
const breathMilliseconds = 1800;
const place = new RestoredPlace(document.documentElement);
const calm = new Calm(window);
const comet = new Comet(new LapTrack(BrandMark.fullCut));
const topComet = CometPath.find(document, '#top [data-comet]');
const agentComet = CometPath.find(document, '#agent [data-comet]');
const loopComet = CometPath.find(document, '#loop [data-comet]');
const motion = new AutoMotion(document, calm);
const openingLap = new OpeningLap(document, comet, topComet);
const figures = {
  top: LapCarry.figure(document, '#top', topComet),
  agent: LapCarry.figure(document, '#agent', agentComet),
  loop: LapCarry.figure(document, '#loop', loopComet),
};

new HeaderTone(document).start(motion);
new KeyboardUse(document.documentElement).start();
openingLap.run(openingLapMilliseconds, calm.matches);
new HeadlineRotor(document, motion, () => openingLap.breathe(breathMilliseconds)).start(headlineTermMilliseconds, calm);
LoopStage.find(document, comet, loopComet)?.start(calm, motion);
StateStage.startAll(document, calm, motion);
place.release();
ScopeWheel.find(document, motion)?.start();
FolderTree.find(document)?.start();
new ChartTips(document).start();
CopyButtons.for(document, navigator.clipboard)?.start();
new OpenTarget().start();
new LapCarry()
  .add(figures.top, figures.agent, LapCarry.resting(comet, () => openingLap.restingTail))
  .add(figures.agent, figures.loop, LapCarry.closing(comet))
  .start();
motion.start();
place.keep();
