import React from 'react';
import { Composition, Solid, registerRoot } from 'remotion';
import { paper, type PaperParams } from '@remotion/effects/paper';

export interface PaperLabProps {
  solidColor?: string;
  paperParams?: PaperParams;
}

const PaperLabScene: React.FC<PaperLabProps> = ({
  solidColor = '#F1EAE0',
  paperParams = {},
}) => {
  return (
    <Solid
      width={1080}
      height={1920}
      color={solidColor}
      effects={[paper(paperParams)]}
    />
  );
};

const PaperLabRoot: React.FC = () => {
  return (
    <Composition
      id="PaperTest"
      component={PaperLabScene as React.FC<Record<string, unknown>>}
      durationInFrames={1}
      fps={60}
      width={1080}
      height={1920}
      defaultProps={{
        solidColor: '#F1EAE0',
        paperParams: {
          amount: 1,
          colorFront: '#E8DFD1',
          colorBack: '#FCF8F2',
          contrast: 0.25,
          roughness: 0.08,
          fiber: 0.45,
          fiberSize: 0.2,
          crumples: 0.15,
          crumpleSize: 0.35,
          folds: 0.25,
          foldCount: 2,
          drops: 0.15,
          fade: 0.5,
          seed: 11,
          scale: 0.7,
        },
      }}
    />
  );
};

registerRoot(PaperLabRoot);
