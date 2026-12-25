<!--
  THE TEXT OF THE WEBSITE
  Edit anything below, save, and reload the page (see EDITING.md for how to preview and publish).
  A block starts with a line like  ## home.hero.title  and runs until the next ## line. Do not rename the ## keys.
  You can write: blank-line separated paragraphs, - bullet lists, **bold**, *italic*, [link text](https://example.com),
  [link to a page here](#/math), $maths like \lambda_{ui}$ inline, $$display maths$$ on its own lines, and \$ for a dollar sign.
-->

## brand
Exposure-aware recommendation

## footer.1
This is an independent portfolio project.

## footer.2
Listening data: the Last.fm 1K users dataset (Celma, 2010). Every simulation on this site uses synthetic data.

## nav.home
Home
## nav.math
Math
## nav.simulation
Simulation
## nav.lastfm
Last.fm
## nav.about
About

<!-- ===================================================================== HOME -->

## home.hero.title
A zero in your listening history can mean two different things.

## home.hero.lede
Streaming services record how many times each person plays each track. Most of that record is empty: the sparsest listeners in this project played fewer than 0.2% of the tracks available to them. An empty entry could mean the listener heard the track and chose not to play it again, or that they never came across it at all. This project builds a model that tries to tell those two cases apart, and tests whether doing so produces better music recommendations.

## home.grid.intro
Each row of this grid is a made-up listener and each column is a track. Green squares are tracks that were played. Press the button to reveal something a real dataset never shows: which of the empty squares are tracks the listener had actually heard.

## home.grid.button.show
Show what the data hides

## home.grid.button.hide
Hide it again

## home.cta.sim
Try the live simulation

## home.cta.math
Read the maths

## home.found.title
What the dissertation found

## home.found.intro
The dissertation compared five models on the listening records of 250 Last.fm users who play very few tracks. For each listener, a model produces a list of 20 suggested tracks, and the scores below measure how often a track the listener really played next appears in that list, and how high up. Each real-data result comes from a single run of each model, so small differences are hints rather than firm conclusions.

## home.found.1.stat
$2.3 \text{ to } 2.7\times$

## home.found.1.title
Adding the exposure idea improved the recommendations

## home.found.1.body
The two simplest models with an exposure switch (called ZIP-MF and ZIP-HPF) placed the right track higher in the list than the models without one, scoring 2.3 and 2.7 times higher on a standard measure called NDCG@20. That measure runs from 0 to 1 and rewards a model more the nearer the top of the 20-track list the played track appears. The best model overall, which pools exposure information (explained on the Math page), scored 0.051, and the played track was somewhere in its top 20 for 12.5% of test plays.

## home.found.1.caveat
The gain depends on how many hidden factors the model uses. When that number was chosen automatically, the best model lost 7.9% of its score.

## home.found.2.stat
$4\times$

## home.found.2.title
But it is worse at predicting exact play counts

## home.found.2.body
For tracks a listener really played, the best model's typical error in the number of plays was four times that of the simplest model (10.4 plays against 2.6). For tracks sampled as probably never heard, its error was 6.6 times smaller (0.005 against 0.033).

## home.found.2.caveat
The second comparison flatters any model that predicts small numbers: a model that always predicted zero would score perfectly on it.

## home.found.3.stat
$18 \text{ to } 20\times$

## home.found.3.title
Sharing exposure information made it learnable

## home.found.3.body
In a controlled simulation, the chance that a listener had been exposed to a track was recovered with 18 times less error (using the faster fitting method) or 20 times less (using the slower, exact method) when listeners and tracks each shared one exposure effect across the whole table, instead of giving every listener-track pair a separate guess. Across 50 further simulated datasets with the faster method, the gap ranged from 17 to 26 times. The submitted dissertation reports 9.7 and 12 times, from an earlier run.

## home.found.3.caveat
This shows the model can find the answer when the data were built that way. With real data, nobody can check whether the split into exposure and taste is right.

## home.how.title
How the model works

## home.how.intro
The model has three ingredients. The Math page explains each of them step by step.

## home.how.1.title
Counting plays

## home.how.1.body
The number of times a listener plays a track is modelled with a Poisson distribution, the standard way to describe counts of events. Its average, written $\lambda_{ui}$ for listener $u$ and track $i$, is high when the listener's tastes match the character of the track.

## home.how.2.title
A hidden switch for exposure

## home.how.2.body
For every listener and track there is a hidden yes-or-no switch, written $Z_{ui}$: was this listener ever exposed to this track? If not, the number of plays is zero whatever they would have thought of it. If so, the number of plays follows the Poisson model.

## home.how.3.title
Beliefs expressed as probabilities

## home.how.3.body
Everything unknown, including the switch, gets a probability distribution that starts as a reasoned guess (the prior) and is updated by the data. The model is fitted in two ways, a fast approximate one and a slower exact one, so the two can be compared.

## home.limits.title
What this does not show

## home.limits.intro
A project like this should say where its evidence is thin. These are the main limits.

## home.limits.1.title
Limits of the evidence

## home.limits.1.body
The results come from one dataset, and from a deliberately sparse group of 250 listeners. Rankings on real data come from a single fit per model, so small differences could be chance.

The model also cannot prove that its exposure estimates are right. Play counts alone cannot reveal whether an empty entry means "never met" or "not interested". The pooled model assumes that exposure is the sum of a listener effect and a track effect, and that is an assumption, not a finding.

## home.limits.2.title
The cost of running it

## home.limits.2.body
A hidden switch for every listener-track pair means the work in each step grows with the number of pairs. With 500 listeners and 78,532 tracks, one step of the exact fitting method took 5 to 10 seconds for the models that have the switch. [The measured timings are on the Simulation page.](#/simulation)

## home.prod.title
From this project to a real recommender

## home.prod.intro
A research project and a working recommender differ in several ways. Four of them matter most here.

## home.prod.body
- A streaming service logs which tracks it showed to each listener, so exposure is partly observed instead of hidden. That removes most of the difficulty of inferring it, and the logged views could be fed into the model as extra information.
- Skips and listening time are signals that a simple play count lacks.
- The switch needs a value for every listener-track pair, which does not scale to a full catalogue. Using only a sample of the empty entries is one possible fix. It is proposed here, not built.
- Two comparable methods from the research literature were not tested against (ExpoMF and zero-inflated Poisson regression). Scores computed on past data are also not the same as measuring whether listeners really play more, which only a live experiment can show.

<!-- ===================================================================== MATH -->

## math.title
The maths behind the model

## math.intro
This page explains how the five models in the project are built, starting with the simplest and adding one idea at a time. You do not need to follow every equation to follow the argument. Each formula comes with a short plain-language note beside it, and the two interactive demonstrations near the bottom show the central ideas without any algebra.

## math.code
The code is public: [the dissertation code](https://github.com/sianapolis/zero-inflation-poisson-matrix-factorisation) and [the scalable library](https://github.com/sianapolis/zip-library). The dissertation itself is not published on this site.

## math.glossary.title
Plain-English glossary

## math.glossary
- **Latent variable:** a quantity we never observe directly but infer from what we do observe, such as how much a listener likes a genre.
- **Poisson distribution:** a standard model for counts of events, such as the number of times a track is played.
- **Gamma distribution:** a standard model for positive quantities that can be small or large. It is used here for tastes and track characteristics.
- **Prior and posterior:** the prior is what we believe before seeing the data, and the posterior is what we believe afterwards.
- **Sigmoid, $\sigma(x)$:** a curve that turns any number into a probability between 0 and 1.
- **CAVI:** a fast method that approximates the posterior with a simpler distribution.
- **Gibbs sampling:** a slower method that draws random samples from the posterior one unknown at a time. Run long enough, it is exact.
- **Notation:** $u$ counts listeners, $i$ counts tracks, and $k$ counts hidden factors (think of them as genres or moods).

## math.ideas.title
Two ideas to start with

## math.ideas.intro
Everything that follows rests on two ideas: hidden quantities that explain what we can see, and beliefs that are updated by data.

## math.ideas.1.title
Hidden quantities

## math.ideas.1.body
A streaming log says how many times someone played a track, but not why. A latent variable model invents hidden quantities that would explain the counts and then infers them from the data. Here there are three kinds: a taste vector $\theta_u$ for each listener, a character vector $\beta_i$ for each track, and an exposure switch $Z_{ui}$ for each listener-track pair.

## math.ideas.2.title
Updating beliefs with data

## math.ideas.2.body
Bayesian statistics treats every unknown as a quantity about which we hold a belief. A prior states the belief before seeing the data. Bayes' rule combines it with the likelihood, which says how probable the data are for each possible value of the unknown, to give the posterior.

$$p(\theta \mid y) \;\propto\; p(y \mid \theta)\, p(\theta)$$

Read this as: belief after the data is proportional to how well each value explains the data, times the belief before.

## math.methods.title
Two ways to do the calculation

## math.methods.intro
For models of this size the posterior cannot be written down exactly, so it has to be approximated. The project fits every model both ways and compares them.

## math.methods.gibbs.title
Gibbs sampling

## math.methods.gibbs.body
Gibbs sampling visits each unknown in turn and draws a random value for it from its distribution given the current values of all the others. After a warm-up period, the draws behave like samples from the true posterior. It is exact if run long enough, but each draw takes time.

## math.methods.cavi.title
CAVI (variational inference)

## math.methods.cavi.body
CAVI replaces the true posterior with a simpler distribution and improves it step by step. The score that it improves, the evidence lower bound (ELBO), measures how closely the simple distribution matches the truth.

$$\mathrm{ELBO}(q)=\mathbb{E}_q[\log p(y,\theta)]-\mathbb{E}_q[\log q(\theta)]$$

It is much faster than sampling, but it tends to understate how uncertain the answer really is.

## math.models.title
The five models

## math.models.intro
Choose a model from the list. Each one builds on the one before it. Under each heading the formula is on the left and a plain-language note is on the right.

## math.models.choose
Choose a model

## math.head.assume
What the model assumes

## math.head.trick
A trick that makes the calculation manageable

## math.head.cavi
Fast approximate fitting (CAVI)

## math.head.gibbs
Exact fitting by sampling (Gibbs)

## math.head.predict
From the fitted model to a recommendation

## math.pf.blurb
This is the baseline. Every empty entry is treated as an ordinary zero count, so the huge number of empty entries is effectively ignored.

## math.pf.assume
$$y_{ui}\sim\mathrm{Poisson}(\lambda_{ui}),\qquad \lambda_{ui}=\sum_{k=1}^{K}\theta_{uk}\,\beta_{ik}$$

$$\theta_{uk}\sim\mathrm{Gamma}(a_\theta,b_\theta),\qquad \beta_{ik}\sim\mathrm{Gamma}(a_\beta,b_\beta)$$

## math.pf.assume.help
The number of times listener $u$ plays track $i$ is a random count with average $\lambda_{ui}$. That average adds up, over $K$ hidden factors, how much the listener likes each factor ($\theta_{uk}$) times how strongly the track has it ($\beta_{ik}$). The Gamma lines are the starting beliefs about these positive numbers.

## math.pf.trick
$$y_{ui}=\sum_{k}y_{uik},\qquad y_{uik}\sim\mathrm{Poisson}(\theta_{uk}\beta_{ik})$$

$$(y_{ui1},\dots,y_{uiK})\mid y_{ui}\sim\mathrm{Multinomial}\big(y_{ui};\rho_{ui1},\dots,\rho_{uiK}\big),\qquad \rho_{uik}=\frac{\theta_{uk}\beta_{ik}}{\sum_{k'}\theta_{uk'}\beta_{ik'}}$$

## math.pf.trick.help
A sum of independent Poisson counts is itself Poisson, so each play can be imagined as coming from one hidden factor. We never see which one, but given the total we can work out how likely each factor was. That turns one hard problem into a series of easy ones.

## math.pf.cavi
$$q(\theta_{uk})=\mathrm{Gamma}\Big(a_\theta+\sum_i\mathbb{E}[y_{uik}],\;\; b_\theta+\sum_i\mathbb{E}[\beta_{ik}]\Big)$$

$$\mathbb{E}[y_{uik}]\approx y_{ui}\,\frac{\mathbb{E}[\theta_{uk}]\,\mathbb{E}[\beta_{ik}]}{\sum_{k'}\mathbb{E}[\theta_{uk'}]\,\mathbb{E}[\beta_{ik'}]}$$

The update for $\beta_{ik}$ is the mirror image of the first line.

## math.pf.cavi.help
CAVI keeps a simple Gamma distribution, called $q$, for each unknown and improves them in turn while holding the others fixed. Each update adds the plays credited to a factor to the prior's first number, and the total strength on the other side to its second. It stops when the score no longer improves.

## math.pf.gibbs
$$\theta_{uk}\mid\cdot\;\sim\;\mathrm{Gamma}\Big(a_\theta+\sum_i y_{uik},\;\; b_\theta+\sum_i\beta_{ik}\Big)$$

$$\beta_{ik}\mid\cdot\;\sim\;\mathrm{Gamma}\Big(a_\beta+\sum_u y_{uik},\;\; b_\beta+\sum_u\theta_{uk}\Big)$$

## math.pf.gibbs.help
The same formulas now produce random draws instead of improved guesses. One cycle splits the plays among the factors, draws new tastes, then draws new track characteristics. The dot in the condition means "given everything else".

## math.pf.predict
$$\mathbb{E}[y^*_{ui}]=\sum_k\mathbb{E}[\theta_{uk}]\,\mathbb{E}[\beta_{ik}]$$

## math.pf.predict.help
The predicted number of plays is the model's average belief about the rate. To recommend tracks, rank the ones a listener has not yet played by this number.

## math.hpf.blurb
This adds a separate overall level for each listener and each track, so that heavy listeners and big hits are handled on their own scale.

## math.hpf.assume
$$\theta_{uk}\sim\mathrm{Gamma}(a_\theta,r_u),\qquad r_u\sim\mathrm{Gamma}\Big(a'_\theta,\tfrac{a'_\theta}{b'_\theta}\Big)$$

$$\beta_{ik}\sim\mathrm{Gamma}(a_\beta,v_i),\qquad v_i\sim\mathrm{Gamma}\Big(a'_\beta,\tfrac{a'_\beta}{b'_\beta}\Big)$$

The count model is the same as for PF.

## math.hpf.assume.help
Some listeners play thousands of tracks and others a handful. A few tracks are hits and most are obscure. The new numbers $r_u$ and $v_i$ give each listener and each track its own overall level. A large $r_u$ shrinks all of that listener's tastes, meaning they play little overall.

## math.hpf.trick
The same splitting of each count among the hidden factors is used as for PF.

## math.hpf.cavi
$$q(\theta_{uk})=\mathrm{Gamma}\Big(a_\theta+\sum_i\mathbb{E}[y_{uik}],\;\; \mathbb{E}[r_u]+\sum_i\mathbb{E}[\beta_{ik}]\Big)$$

$$q(r_u)=\mathrm{Gamma}\Big(Ka_\theta+a'_\theta,\;\; \tfrac{a'_\theta}{b'_\theta}+\sum_k\mathbb{E}[\theta_{uk}]\Big)$$

## math.hpf.cavi.help
Compared with PF, the fixed starting number is replaced by the listener's own level $r_u$, which is itself updated from the data at every step. The updates for tracks mirror this with $v_i$.

## math.hpf.gibbs
$$\theta_{uk}\mid\cdot\;\sim\;\mathrm{Gamma}\Big(a_\theta+\sum_i y_{uik},\;\; r_u+\sum_i\beta_{ik}\Big)$$

$$r_u\mid\cdot\;\sim\;\mathrm{Gamma}\Big(Ka_\theta+a'_\theta,\;\; \tfrac{a'_\theta}{b'_\theta}+\sum_k\theta_{uk}\Big)$$

## math.hpf.gibbs.help
As for PF, but each cycle also draws a new overall level for every listener and every track.

## math.hpf.predict
$$\mathbb{E}[y^*_{ui}]=\sum_k\mathbb{E}[\theta_{uk}]\,\mathbb{E}[\beta_{ik}]$$

## math.hpf.predict.help
The prediction is the same as for PF. The hierarchy changes the fitted numbers but not the formula.

## math.zipmf.blurb
This adds the exposure switch. Each listener-track pair gets its own exposure probability, starting from a Beta distribution. The first demonstration below shows why this version cannot learn exposure from the data.

## math.zipmf.assume
$$Z_{ui}\mid\pi_{ui}\sim\mathrm{Bernoulli}(\pi_{ui}),\qquad \pi_{ui}\sim\mathrm{Beta}(a_\pi,b_\pi)$$

$$y_{ui}\mid Z_{ui}\sim\begin{cases}\text{always }0 & \text{if } Z_{ui}=0\\[2pt] \mathrm{Poisson}(\lambda_{ui}) & \text{if } Z_{ui}=1\end{cases}$$

## math.zipmf.assume.help
$Z_{ui}=1$ means listener $u$ was exposed to track $i$, and $\pi_{ui}$ is the probability of that. If not exposed, the count is zero for certain. If exposed, it follows the Poisson model as before. A positive count therefore proves exposure, while a zero could mean either case.

## math.zipmf.trick
The hidden counts are split among the factors only for pairs that were exposed. Pairs that were not exposed contribute nothing.

## math.zipmf.cavi
$$\phi_{ui}=\mathbb{E}[Z_{ui}]=\begin{cases}1 & y_{ui}>0\\[4pt] \sigma\Big(\psi(a_{\pi,ui})-\psi(b_{\pi,ui})-\sum_k\mathbb{E}[\theta_{uk}]\,\mathbb{E}[\beta_{ik}]\Big) & y_{ui}=0\end{cases}$$

$$q(\pi_{ui})=\mathrm{Beta}\big(a_\pi+\phi_{ui},\;\; b_\pi+1-\phi_{ui}\big)$$

$$q(\theta_{uk})=\mathrm{Gamma}\Big(a_\theta+\sum_i\phi_{ui}\,\mathbb{E}[y_{uik}],\;\; b_\theta+\sum_i\phi_{ui}\,\mathbb{E}[\beta_{ik}]\Big)$$

Here $\psi$ is the digamma function and $\sigma$ is the sigmoid.

## math.zipmf.cavi.help
$\phi_{ui}$ is the model's current belief that the pair was exposed. For a positive count it is 1. For a zero it falls when the predicted rate $\lambda$ is high, because a zero would then be surprising for an exposed listener. Taste updates count each pair only in proportion to $\phi_{ui}$.

## math.zipmf.gibbs
$$P(Z_{ui}=1\mid y_{ui}=0,\cdot)=\sigma\big(\mathrm{logit}\,\pi_{ui}-\lambda_{ui}\big)$$

$$\pi_{ui}\mid Z_{ui}\;\sim\;\mathrm{Beta}\big(a_\pi+Z_{ui},\;\; b_\pi+1-Z_{ui}\big)$$

$$\theta_{uk}\mid\cdot\;\sim\;\mathrm{Gamma}\Big(a_\theta+\sum_i Z_{ui}\,y_{uik},\;\; b_\theta+\sum_i Z_{ui}\,\beta_{ik}\Big)$$

Here $\mathrm{logit}\,\pi=\ln\big(\pi/(1-\pi)\big)$.

## math.zipmf.gibbs.help
For every empty pair the sampler flips a weighted coin, using exactly the probability on the first line, to decide whether the listener was exposed. It then updates everything else using only the pairs that came up "exposed".

## math.zipmf.predict
$$\mathbb{E}[y^*_{ui}]\approx\phi_{ui}\,\lambda_{ui}$$

## math.zipmf.predict.help
The dissertation ranks tracks by this score: the rate, discounted by the chance that the listener was exposed at all. Because $\phi$ shrinks as $\lambda$ grows, the score does not always rise with the rate. The second demonstration below shows why. An alternative score, $\pi_{ui}\lambda_{ui}$, always rises with the rate.

## math.ziphpf.blurb
This combines the overall levels from HPF with the exposure switch from ZIP-MF. The exposure part is unchanged, so it has the same weakness as ZIP-MF.

## math.ziphpf.assume
$$Z_{ui}\sim\mathrm{Bernoulli}(\pi_{ui}),\qquad \pi_{ui}\sim\mathrm{Beta}(a_\pi,b_\pi)$$

$$\theta_{uk}\sim\mathrm{Gamma}(a_\theta,r_u),\qquad \beta_{ik}\sim\mathrm{Gamma}(a_\beta,v_i)$$

The levels $r_u$ and $v_i$ have the same priors as in HPF.

## math.ziphpf.assume.help
Both additions are present. They do not interfere with each other: the exposure part is exactly as in ZIP-MF and the hierarchy exactly as in HPF.

## math.ziphpf.trick
As for ZIP-MF, the hidden counts are split among the factors only for exposed pairs.

## math.ziphpf.cavi
$$q(\theta_{uk})=\mathrm{Gamma}\Big(a_\theta+\sum_i\phi_{ui}\,\mathbb{E}[y_{uik}],\;\; \mathbb{E}[r_u]+\sum_i\phi_{ui}\,\mathbb{E}[\beta_{ik}]\Big)$$

The updates for $\phi_{ui}$ and $\pi_{ui}$ are as in ZIP-MF, and those for $r_u$ and $v_i$ are as in HPF.

## math.ziphpf.cavi.help
Only the taste and track updates need both ideas at once. They count each pair in proportion to the belief that it was exposed, and they use the listener's own overall level.

## math.ziphpf.gibbs
$$\theta_{uk}\mid\cdot\;\sim\;\mathrm{Gamma}\Big(a_\theta+\sum_i Z_{ui}\,y_{uik},\;\; r_u+\sum_i Z_{ui}\,\beta_{ik}\Big)$$

The switch $Z_{ui}$ and the exposure probability $\pi_{ui}$ are drawn as in ZIP-MF, and $r_u$ and $v_i$ as in HPF.

## math.ziphpf.gibbs.help
A sampler cycle draws the switches first, then the exposure probabilities, the overall levels, and finally the tastes and track characteristics.

## math.ziphpf.predict
$$\mathbb{E}[y^*_{ui}]\approx\phi_{ui}\sum_k\mathbb{E}[\theta_{uk}]\,\mathbb{E}[\beta_{ik}]$$

## math.ziphpf.predict.help
As in ZIP-MF, the predicted rate is discounted by the probability of exposure.

## math.pooled.blurb
This is the model proposed in the dissertation. Exposure becomes a listener effect plus a track effect, so every pair learns from the whole table.

## math.pooled.assume
$$c_u\sim\mathcal N(0,\sigma_c^2),\qquad d_i\sim\mathcal N(0,\sigma_d^2)$$

$$\eta_{ui}=c_u+d_i,\qquad \pi_{ui}=\sigma(\eta_{ui})$$

The rest of the model is as in ZIP-HPF.

## math.pooled.assume.help
Instead of one free exposure probability for every pair, each listener gets a single number $c_u$ (how easily they come across tracks) and each track gets a single number $d_i$ (how easily it is found). Adding them and passing the sum through the sigmoid gives the probability. The model now has $n+m$ exposure numbers instead of $n\times m$, and each is informed by a whole row or column of data.

## math.pooled.trick
$$\frac{(e^{\eta})^{a}}{(1+e^{\eta})^{b}}=2^{-b}\,e^{\kappa\eta}\;\mathbb{E}_{\omega\sim\mathrm{PG}(b,0)}\Big[e^{-\omega\eta^{2}/2}\Big],\qquad \kappa=a-\tfrac{b}{2}$$

Here $a=Z_{ui}$ and $b=1$, so $\kappa_{ui}=Z_{ui}-\tfrac12$. PG is the Pólya-Gamma distribution.

## math.pooled.trick.help
The sigmoid makes the exposure part awkward to update. This identity, due to Polson, Scott and Windle, adds one extra random number $\omega_{ui}$ per pair. Given it, the exposure effects can be updated with ordinary bell-curve formulas.

## math.pooled.cavi
$$q(\omega_{ui})=\mathrm{PG}(1,\xi_{ui}),\qquad \xi_{ui}=\sqrt{\mathbb{E}[\eta_{ui}^{2}]},\qquad \bar\omega_{ui}=\frac{\tanh(\xi_{ui}/2)}{2\,\xi_{ui}}$$

$$q(c_u)=\mathcal N\big(\mu^c_u,(\tau^c_u)^{-1}\big),\qquad \tau^c_u=\sum_i\bar\omega_{ui}+\frac{1}{\sigma_c^{2}}$$

$$\mu^c_u=\frac{1}{\tau^c_u}\sum_i\Big[\big(\phi_{ui}-\tfrac12\big)-\bar\omega_{ui}\,\mu^d_i\Big]$$

The update for $d_i$ is the mirror image. For a zero, $\phi_{ui}=\sigma(\mu^c_u+\mu^d_i-\lambda_{ui})$. This is equivalent to an older approximation, the Jaakkola-Jordan bound.

## math.pooled.cavi.help
These are bell-curve (Gaussian) updates. Each listener's exposure effect is a weighted average of the evidence from all of their tracks, and each track's effect is the same over all of its listeners. That sharing is the pooling.

## math.pooled.gibbs
$$\omega_{ui}\mid\cdot\;\sim\;\mathrm{PG}(1,\,c_u+d_i)$$

$$c_u\mid\cdot\;\sim\;\mathcal N\Big(\tfrac{1}{\tau^c_u}\sum_i(\kappa_{ui}-\omega_{ui}\,d_i),\;(\tau^c_u)^{-1}\Big),\qquad \tau^c_u=\sum_i\omega_{ui}+\tfrac{1}{\sigma_c^{2}}$$

The update for $d_i$ is the mirror image. The other unknowns are drawn as in ZIP-HPF.

## math.pooled.gibbs.help
A sampler cycle gains one step: draw the helper numbers $\omega_{ui}$, then every $c_u$ and $d_i$, then everything else. The result is exact, not approximate.

## math.pooled.predict
$$\mathbb{E}[y^*_{ui}]\approx\phi_{ui}\,\lambda_{ui},\qquad \phi_{ui}=\sigma(c_u+d_i-\lambda_{ui})\ \text{ for a zero}$$

## math.pooled.predict.help
The prediction takes the same form as in the other zero-inflated models, but the exposure probability now comes from the listener and track effects, which were learned from the whole table.

## math.guide.how
What the sliders do

## math.guide.look
What to look for

## math.beta.title
Why separate exposure guesses cannot learn

## math.beta.intro
The first two zero-inflated models give every listener-track pair its own exposure probability, with a starting belief expressed as a Beta distribution. This demonstration shows why that design fails: with only one observation per pair, the data can barely move the belief away from where it started. That matters because it means those models cannot discover anything about exposure from the data, however large the dataset is.

## math.beta.how
- The first two sliders set the starting belief about the exposure probability. Larger values mean a more confident starting belief.
- The third slider sets how strongly the model believes, after looking at this one pair, that the listener was exposed. At 1 the pair was a played track, so exposure is certain. At 0 the pair was empty.
- The grey curve is the belief before seeing the data. The lime curve is the belief afterwards.

## math.beta.look
- Move the third slider from 0 to 1. The lime curve shifts, but it always stays inside the violet band.
- Raise the first two sliders. The band narrows, because a confident starting belief is harder for one observation to move.
- Read the width of the band in the numbers. It depends only on the starting belief, never on how much data the model has seen.

## math.beta.caption
Belief about the exposure probability $\pi_{ui}$ of one listener-track pair

## math.beta.key.prior
before seeing the pair

## math.beta.key.post
after seeing the pair

## math.beta.key.band
where the average belief can end up

## math.beta.after
This limit shows up in the simulations. With the starting belief used in the dissertation, an empty pair ends at the bottom of the band, at $0.333$, and a played pair at the top, at $0.5$, whatever the truth. The pooled model escapes the limit because each of its exposure effects is informed by a whole row or column of the table, not by a single pair.

## math.gate.title
How the exposure switch changes a recommendation

## math.gate.intro
Once a model has an exposure switch, an empty entry has two possible explanations, and the model must decide how much weight to give each. This demonstration shows that calculation for one empty entry and how it changes the score used to rank tracks. It matters because ranking by the raw rate and ranking by the exposure-adjusted score can put different tracks at the top.

## math.gate.how
- The first slider is $\lambda$, the model's predicted rate: how often the listener would play the track if they had been exposed to it.
- The second slider is $\pi$, the model's prior probability that the listener was exposed.
- The bar shows, for an entry with no plays, where that zero most probably came from.

## math.gate.look
- With a low $\lambda$, a zero is unsurprising for an exposed listener, so the bar is mostly violet.
- Raise $\lambda$. A zero from an exposed listener becomes unlikely, so the bar turns grey: the model concludes that the listener probably never met the track.
- On the plot, the violet curve rises and then falls as $\lambda$ grows, while the cyan line keeps rising.
- A track with a very high predicted rate and no plays can therefore score lower than a track with a moderate rate.

## math.gate.bar.title
Where a zero comes from

## math.gate.bar.grey
grey: the listener was never exposed

## math.gate.bar.violet
violet: exposed, but the Poisson process gave no plays

## math.gate.caption
Two ways to score a track, as a function of its predicted rate $\lambda$

## math.gate.key.expected
$\pi\lambda$: rate times prior exposure probability (keeps rising, so it runs off the top of the chart)

## math.gate.key.gated
$\phi\lambda$: rate times probability of exposure given a zero (used in the dissertation)

## math.gate.readout.title
Numbers for the current setting

<!-- ===================================================================== SIMULATION -->

## sim.title
Simulation: can the model find the truth?

## sim.intro
In a simulation we create the data ourselves, so we know the right answers and can check how closely each model recovers them. That is impossible with real listening data, where the truth is hidden. This page has four parts: the settings used in the dissertation, the results of those simulations, a sandbox where you can run a small version yourself, and measurements of how much computing the models need.

## sim.setup.title
Dissertation settings

## sim.setup.intro
The table lists the settings of the main simulation. Each of the five models was fitted to data generated by its own assumptions, using two fitting methods: CAVI, which is fast and approximate, and Gibbs sampling, which is slower and exact in the long run.

## sim.setup.burn
**A note on the sampler settings.** The dissertation text (Section 4.1.1) and its Figure 2 use 300 warm-up draws and 400 kept draws. The released script lists the two numbers the other way round. Either way the total is 700 draws.

## sim.results.title
Simulation results

## sim.results.intro
These results come from re-running the dissertation's simulation script on 50 different simulated datasets, each with 100 listeners, 500 tracks and 50 hidden factors. They answer three questions. How well does each model recover the average play rate? How well does it recover the exposure probability? And what happens when a model with an exposure switch is given data that contain no such switch?

## sim.box.title
Error across 50 datasets

## sim.box.intro
The error measure is the mean squared error: the average of the squared gaps between each estimate and the truth. Each dot is one simulated dataset and each box covers the middle half of the results. For the two error plots, lower is better. For the R-squared plot, higher is better: it measures how closely the estimated rates follow the true ones on a logarithmic scale, with 1 meaning a perfect match.

## sim.avg.title
The same results as averages

## sim.avg.intro
The table gives the average over the 50 datasets, with the typical spread from one dataset to the next after the plus-minus sign.

## sim.avg.read
**What the numbers say.** With an independent Beta(2, 3) starting belief, ZIP-MF and ZIP-HPF cannot learn the exposure probability: their error is about 0.034 in every dataset. The pooled model reaches about 0.003. The models with a hierarchy have much larger and more variable rate errors than the simple model, and pooling reduces them only partly. Note that the exposure comparison between rows mixes different simulated datasets. The next table holds the data fixed.

## sim.iso.title
Same data, separate versus pooled exposure

## sim.iso.intro
The comparison above mixes different datasets, so this one fits both exposure designs to exactly the same data, which is the fairest test of the pooling idea. The numbers are the average squared error in the estimated exposure probability, so lower is better.

## sim.mis.title
Do separate exposure guesses learn anything?

## sim.mis.intro
Here ZIP-MF and ZIP-HPF are given data that contain no exposure switch at all. A model that could learn would report that nearly everything was exposed. The table shows the average estimated exposure probability for empty entries and for played entries. With the Beta(2, 3) starting belief, theory says empty entries end at $0.333$ and played entries at $0.5$.

## sim.close.title
One dataset up close

## sim.close.intro
This is the first of the simulated datasets, using seed 42. Choose a fit from the list to see its estimates plotted against the truth. Points on the dotted line are perfect. The right-hand plot shows how the fit's objective score settled down as it ran.

## sim.init.note
**The starting point matters for CAVI.** The CAVI fits above begin with every hidden factor identical, as in the dissertation, so tiny rounding errors in the computer decide which solution they reach. Starting instead from slightly random values changes the results, sometimes a lot. In the list above, choose "from a random start": the rate error of HPF falls from 85 to 8.8, while the R-squared of ZIP-MF falls from 0.35 to 0.03. Those random-start runs all stopped at the 500-step limit and cover one start each, so neither version is settled. The sandbox below uses a random start.

## sim.diff.summary
Differences from the submitted dissertation

## sim.diff.intro
These files are what the released script reproduces: I re-ran the fits and obtained the same values. They differ from some numbers in the submitted PDF. The table compares the average rate error over 50 datasets in Figure 4 of the dissertation with these files.

## sim.diff.outro
The exposure comparison differs more. The dissertation's Table 2 reports an error of 0.0651 for separate exposure against 0.0067 for pooled (9.7 times for CAVI, and 12 times for Gibbs). Re-running the same check gives 0.0613 against 0.0034 (18 times) and 0.0616 against 0.0031 (20 times). The direction is the same and the gap is larger.

## sim.sandbox.title
Run it yourself

## sim.sandbox.intro
The sandbox runs a small version of the simulation inside your browser. You choose how the data are generated, which models to fit and how much data to use. The page then shows how closely each model recovers the truth. To keep it quick, the data are small (at most 60 listeners and 200 tracks), so expect rougher results than in the dissertation. Smaller data also means less to pool over, so the gap between pooled and separate exposure is smaller here (roughly 2 to 4 times in my checks, against 18 to 20 times in the larger simulation).

## sim.sandbox.how
- Press one of the presets, or choose your own models and settings.
- Press Run simulation. Each model is fitted to freshly generated data.
- In the plots, points on the dotted line mean the model recovered the true value. The lower the error numbers, the better.
- The exposure demonstration is the most informative: compare how close the points sit to the line for ZIP-HPF and for ZIP-HPF Pooled.

## sim.sandbox.engine
The JavaScript version matches the dissertation's Python code to numerical precision when both start from the same point for CAVI, and agrees statistically, not draw for draw, for Gibbs.

## sim.gibbs.warning
**Gibbs sampling on small data.** Gibbs sampling needs many draws and enough data to settle down. With the small datasets and short runs allowed here, its estimates will be noisier and less accurate than in the dissertation's larger runs, and the models with an exposure switch have even less to learn from. Treat these results as an illustration of the method, not as a measurement.

## sim.scale.title
What it costs to scale

## sim.scale.intro
Fitting these models takes real computing effort. The measurements below come from the Last.fm refit used on the next page: 500 listeners and 78,532 tracks on a MacBook Air with 24 GB of memory. The Gibbs figures are seconds per step, taken from 5 steps including set-up.

## sim.scale.read
**Reading the chart.** Doubling the number of hidden factors from 50 to 100 made PF and HPF 70 to 80% slower, but ZIP-MF and ZIP-HPF only 11 to 15% slower, and the pooled model no slower at all. My reading is that the models with an exposure switch spend their time on work over every listener-track pair (about 39 million of them), not on the number of factors. That is why scaling them needs a sparse version of the switch, not fewer factors.

## sim.mem.note
Memory is the highest level reached so far in one session, so later models include the earlier ones.

## sim.cavi.title
The fast method at 100 factors

## sim.cavi.note
One run per model, stopping when the objective improves by less than one part in a million, with a limit of 500 steps. The pooled model reached the limit with its objective still rising slowly, so its fit is not fully settled.

<!-- ===================================================================== LAST.FM -->

## lastfm.title
Last.fm listening data

## lastfm.intro
This page covers the real-data experiments. It will show what the dataset looks like, how each model recommends tracks for one individual listener, and how the models compare overall.

## lastfm.status
**Status.** The interactive parts of this page need a refit of all five models on a larger group of listeners (500 users and 78,532 tracks), which is still running. Until the results are exported, only the dataset description below is live. Nothing here is a mock-up of results.

## lastfm.data.title
The data

## lastfm.data.intro
The Last.fm 1K dataset (Celma, 2010) records the listening histories of 992 users between 2005 and 2009. Every play has a user, a timestamp, an artist and a track.

## lastfm.data.body
Tracks are identified by a MusicBrainz code where one exists, and by artist plus track name for the 11.32% of rows where it is blank. Music is an extreme case of implicit feedback, meaning that people never rate anything and their actions are the only evidence. A play costs nothing and is often not a deliberate choice, so a single play is weak evidence, and an empty entry is more likely to mean "never met" than "disliked".

## lastfm.details.summary
How the dissertation sample was built

## lastfm.details.body
To keep the full table of listeners by tracks in memory, the dissertation kept events from 2009 only. It then removed rarely active listeners and rarely played tracks until the data stopped changing, and finally took the 250 listeners with the highest share of empty entries. The last 10 plays of each listener form the test set, and the 10 before them the validation set. Five tracks that each listener never played are sampled as assumed zeros. They are reported separately, because "never played in this window" is not proof of "never encountered".

## lastfm.details.note
These are the dissertation's numbers. The refit uses a different filter (tracks with at least 5 plays, and the sparsest 500 listeners among those with at least 70 events), so its numbers will differ and will be shown here once they are exported.

## lastfm.coming.title
Coming from the refit

## lastfm.coming.intro
Four features will appear here once the refit results are available.

## lastfm.coming.1.title
Pick a listener

## lastfm.coming.1.body
Search for listeners by the songs and artists they played. See each listener's most played songs and artists, their activity through 2009 with the training, validation and test periods marked, and a profile of their estimated tastes with ranges of uncertainty.

## lastfm.coming.2.title
Twenty recommendations

## lastfm.coming.2.body
Each model's top 20 tracks for that listener, with confirmed plays marked by an icon as well as a colour. For the models with an exposure switch, the predicted rate, the exposure probability and the final score are shown for every track.

## lastfm.coming.3.title
All models compared

## lastfm.coming.3.body
How often each model puts a played track in its top 20, with the number of hits and 95% ranges, and its accuracy on real plays against sampled zeros, so the trade-off is visible. You will be able to switch between 50 and 100 hidden factors.

## lastfm.coming.4.title
How each listener looks to the model

## lastfm.coming.4.body
Each listener's overall activity level $r_u$, their exposure tendency $c_u$ and their strongest hidden factors, each described by the tracks that load most heavily on it. Where a model has no such quantity, the page will say so.

<!-- ===================================================================== ABOUT -->

## about.headline
Data scientist with an MSc in Statistics from the London School of Economics, specialising in recommender systems and Bayesian modelling.

## about.bio
[Placeholder: replace this with two or three sentences about what you build, what you are looking for and what you are proud of.]

## about.exp.title
Experience

## about.exp.intro
Two roles in commodities data analysis came before the MSc.

## about.role.1.title
Data Analyst, Spark Commodities

## about.role.1.when
July 2024 to May 2025

## about.role.1.body
Proposed, built and maintained an analytics dashboard of client usage of the Spark platform, and combined it with sales data in weekly reports that informed commercial strategy. Used difference-in-differences analysis to measure the effect of new functionality.

## about.role.2.title
Data Analyst, General Index

## about.role.2.when
December 2023 to July 2024

## about.role.2.body
Led a project to build a data-driven carbon offset credit pricing model, identifying and integrating non-standard datasets. Wrote more than 20 custom tasks that automated commodities indexing.

## about.edu.title
Education

## about.edu.intro
Both degrees are from the London School of Economics.

## about.edu.1.title
MSc Statistics

## about.edu.1.when
September 2025 to September 2026

## about.edu.1.body
Merit. Dissertation on zero-inflated Poisson factorisation for music recommendation. Modules included Bayesian machine learning, machine learning and data mining, and social network analysis.

## about.edu.2.title
BSc Economics and Economic History

## about.edu.2.when
September 2020 to June 2023

## about.edu.2.body
Upper-second class honours.

## about.skills.title
Skills

## about.skills.intro
The tools and methods used in the projects above.

## about.skills.1.title
Modelling

## about.skills.1.body
Bayesian modelling, recommender systems, regression, causal inference with difference-in-differences, and statistical inference.

## about.skills.2.title
Tools

## about.skills.2.body
Python (pandas, NumPy, scikit-learn, TensorFlow), R, SQL, Excel and Stata.

## about.skills.3.title
Languages

## about.skills.3.body
English, French and Mandarin, all at native level.

<!-- ===================================================================== HOME GRID READOUTS ({curly} words are filled in by the page) -->

## home.grid.readout.observed
{zeros}% of these simulated entries are zero. From the data alone, every zero looks the same.

## home.grid.readout.reveal
This is simulated, so the truth is known: {zeros}% of entries are zero, and {never}% of those zeros are tracks the listener never encountered. The rest were heard and not played. Real data never shows this split.

## home.grid.hover.observed
Listener {u}, track {i}: {y} plays.

## home.grid.hover.reveal
Listener {u}, track {i}: {y} plays. {what} Exposure probability {p}%.

## home.grid.what.played
Exposed and played.

## home.grid.what.heard
Exposed, but the Poisson process happened to give no plays.

## home.grid.what.never
Never exposed, so no play was possible.

## home.grid.alt
A grid of {u} simulated listeners by {i} tracks. Green squares are tracks that were played. Most squares are empty.
