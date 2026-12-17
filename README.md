# Efficient Reward Modeling for General Purpose Robotic Manipulation

Static project site. No build step.

- `index.html` main page
- `maniskill.html` ManiSkill clips
- `policy.html` cloned policy before and after training with the reward model
- `real-robot.html` real-robot clips
- `css/`, `js/`, `data/` shared style, behaviour and chart data (`data/steer.js`: set `q:"good"` or `q:"ok"` per dataset)
- `img/`, `media/` image strips and videos

## Publish on GitHub Pages

1. Create a new public repository, for example `efficient-reward-modeling`.
2. Put the contents of this folder at the root of the repository and push to `main`.
3. In the repository: Settings > Pages > Build and deployment > Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
4. The site appears at `https://erengokmenler.github.io/efficient-reward-modeling/` after a minute or two.

The empty `.nojekyll` file tells GitHub Pages to serve the files as they are.

## Preview locally

    python3 -m http.server 8000

then open http://localhost:8000
