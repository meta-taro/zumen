/**
 * **尺の表（TSV）から、横を時間にした帯の図を起こす**（`src/timeline.ts`）。
 *
 * 表はすべて架空。列の並びは、MV のカット表（場面・秒・素材・種類）を想定した。
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parse as parseYaml } from 'yaml';

import { readLevel, readTrack, secondsOf, timelineFrom } from '../src/timeline.ts';

const CUTS = '場面\t秒\t素材\t種類\n1\t6\t夜明けの川\t動画\n2\t4\t題字\t静止画\n3\t8\t坂道\t動画\n';
const words = { scale: (px: number) => `1 秒 = ${px}px` };

type Out = { palette?: Record<string, string>; nodes: { id: string; label: string; fill?: string; at: { x: number }; size: { w: number } }[]; paths?: { id: string; points: number[][] }[] };

describe('尺の表から帯の図', () => {
  it('時刻は 秒・m:ss・h:mm:ss のどれでも読む', () => {
    assert.equal(secondsOf('8'), 8);
    assert.equal(secondsOf('1:05'), 65);
    assert.equal(secondsOf('1:00:00'), 3600);
    assert.ok(Number.isNaN(secondsOf('秒')));
  });

  it('**見出しがあれば、語で列を選ぶ**（素材が名前、秒が尺、種類が色。1 列目は短い名）', () => {
    const track = readTrack('カット', CUTS);
    assert.deepEqual(track.segments[0], { label: '夜明けの川', short: '1', seconds: 6, kind: '動画' });
    assert.equal(track.segments.length, 3);
  });

  it('見出しが無ければ 1 列目＝名前・2 列目＝秒・3 列目＝種類', () => {
    const track = readTrack('構成', 'イントロ\t10\nサビ\t0:24\n');
    assert.deepEqual(track.segments.map((s) => [s.label, s.seconds, s.kind]), [['イントロ', 10, null], ['サビ', 24, null]]);
  });

  it('値の線は 時刻・値。見出しの 2 列目は単位として段の名前に添える', () => {
    const level = readLevel('短期ラウドネス', '時刻\tLUFS\n0:00\t-24\n0:10\t-20\n');
    assert.equal(level.name, '短期ラウドネス LUFS');
    assert.deepEqual(level.points, [{ t: 0, v: -24 }, { t: 10, v: -20 }]);
  });

  it('**箱は尺の幅で、左から切れ目なく並ぶ。種類ごとに面の色が付く**', () => {
    const out = parseYaml(timelineFrom({ title: 't', tracks: [readTrack('カット', CUTS)], level: null, words })) as Out;
    const boxes = out.nodes.filter((n) => /^s0-/.test(n.id));
    const [a, b, c] = boxes;
    assert.equal(a!.at.x + a!.size.w, b!.at.x, '切れ目がある');
    assert.equal(b!.at.x + b!.size.w, c!.at.x, '切れ目がある');
    assert.equal(a!.size.w / 6, c!.size.w / 8, '幅が尺に比例していない');
    assert.deepEqual(boxes.map((n) => n.fill), ['動画', '静止画', '動画']);
    assert.deepEqual(Object.keys(out.palette!), ['動画', '静止画']);
  });

  it('**名前が箱に入らなければ短い名（番号）にする**（箱の外へ押し出すと、隣の段に重なる）', () => {
    const out = parseYaml(timelineFrom({ title: 't', tracks: [readTrack('カット', '場面\t秒\t素材\n1\t3\tとても長い名前の場面\n2\t60\t長い\n')], level: null, words })) as Out;
    assert.equal(out.nodes.find((n) => n.id === 's0-1')!.label, '1');
  });

  it('**出した正本は、そのまま読めて描け、重なりが無い**', async () => {
    const { placedFindings } = await import('../src/cli.ts');
    const text = timelineFrom({
      title: 'MV（架空）',
      tracks: [readTrack('構成', 'イントロ\t6\nサビ\t12\n'), readTrack('カット', CUTS)],
      level: readLevel('音量', '0:00\t-24\n0:10\t-12\n0:18\t-20\n'),
      words,
    });
    const found = await placedFindings(text);
    assert.deepEqual(found.map((f) => f.code), []);
  });
});
