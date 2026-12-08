---
title: When Good is Good Enough
pubDate: 2026-12-07
image:
  url: /src/assets/images/PIA22913-HubbleSpaceTelescope-ComparisonOfCameraImages-20181204.jpg
  ariaLabel: Hubble Space Telescope on Wikipedia
  alt: A set of three images of the M100 galaxy from the Hubble Space Telescope, showing the improvements made to the optics over the years.
  caption: It was discovered after it's launch that there was a problem with the mirror on the Hubble Space Telescope. NASA determined the images were not good enough and a repair was needed.
  link: https://en.wikipedia.org/wiki/Hubble_Space_Telescope#Flawed_mirror
audio:
  url: https://static.aelitneg.com/audio/good-enough-v2-final-edit.mp3
  length: 17608232
---

Digital audio has a reputation for being perfect – too perfect as a matter of fact. While I may enjoy listening to vinyl more than a streaming service, there's no arguing that a digital recording is a more faithful representation of the original material (fight me). If we're to believe [Shannon and Nyquist](https://en.wikipedia.org/wiki/Nyquist%E2%80%93Shannon_sampling_theorem#Shannon's_original_proof), it's quite literally an exact recreation of the original waveform.

This isn't to say that digital doesn't come with its own set of problems. Where the analogue world exists as a continuum of all possible possibilities, in the digital domain there is a finite limit to the values that we can represent. Coming to terms with this limitation can be hard; at least it was for me. Sometimes we have to accept that an answer is good enough.

I've had a vendetta against a certain fish-themed guitar tuner app for some years now. My current quest is to make sure there is a free (and open-source) way for guitarists around the world to keep their instruments in tune. The journey has taken me deep into the realm of digital signal processing (DSP).

## Not Good Enough

My first, and very naïve, attempt at building a tuner involved using an [AnalyserNode](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode). The AnalyserNode employs some beautiful maths, called a Fast Fourier Transform (FFT), to work out the frequencies present in a signal. The output of the FFT is a series of frequency bins, each containing the amount of that bin's frequency in the input. The frequencies of the bins depend on two things: the sample rate of the input and the size of the FFT. The loudest bin is most likely the fundamental frequency, or pitch.

The distance between two pitches is measured in what is known as [cents](<https://en.wikipedia.org/wiki/Cent_(music)>), and the average human can hear ±5 of them. A good tuner should be at least ±1-2 cents, really the smaller the better. The problem is that there are about 30 cents between some of the frequency bins, even when using an unreasonably large FFT. This was definitely not good enough.

## The Problem

Over the years, I've acquired a couple of DSP textbooks that contain some pretty intimidating maths (I'm looking at you, Oppenheim). I found the friendliest-looking equation from a section titled _Fundamental Frequency Detection_ and got to work implementing the zero-crossing method.

The zero-crossing method is dead simple. The period of a wave is how long it takes to complete one cycle. The frequency of that wave is how many of those cycles complete in one second. Since the sample values range from [-1, 1], it's easy to count how many samples have passed since the last sign change.

I generated samples for a 440 Hz sine wave with a sample rate of 44.1 kHz. Initially, I was chuffed with the detected frequency of 441 Hz. That feeling quickly faded when I realised it was about 4 cents sharp. It was a big improvement on the previous approach, but for me it was still not good enough.

## The Same Problem

Working down the list of fundamental frequency detection algorithms, I employed Claude to help me understand the concept of autocorrelation. Generally speaking, correlation is measuring the similarity (or coherence) between two signals. Autocorrelation is a special case that allows for finding the period of the signal by measuring the correlation between the original signal and delayed copies of itself.

Implementing autocorrelation from scratch was non-trivial, but it was rewarding getting it to the point where it would spit out a number. I was utterly unprepared for the level of shock when out came the same 441 Hz result. At that point I knew that there was something to this – two completely different approaches coming up with the exact same (and still not good enough) answer.

## Quantisation Error

Both zero crossing and autocorrelation suffer from what is known as quantisation error. On their own, they calculate a value that is rounded to the nearest whole number. For zero crossing, the zero occurs somewhere between the 100th and 101st samples. For autocorrelation, the highest coherence happens at a lag of 100 or 101 samples. Neither is bang on and we don't have anything in between. Just as we wouldn't say someone is the 100.2nd person in line, there's no such thing as a sample at index 100.2 in the array.

The part that is absolutely wild to me is that this error changes with both the frequency and the sample rate. For instance, G3 (195.9 Hz) on a guitar is closest to 225 samples, which is off by about 0.02 cents. The next string B3 (246.9 Hz) is closest to 179 samples, which is 4 cents flat. In general, the error gets worse as frequency increases. The chart below shows the quantisation error at each note between E1 and E4, the range of standard bass and guitar strings.

![Line chart showing the quantisation error from E1 to E4 for both 44.1 kHz and 48 kHz sample rates.](../../assets/images/quantisation-error.png)

## YIN and Yang

This was a hard pill for me to swallow. If we're limited to the nearest sample index, the maths was never going to be exactly right, at the very least not for every pitch. Was I to simply accept that this was good enough? Were all digital tuners just... wrong? After a brief existential crisis as a musician, I resolved that this mustn't be the case and that surely there was another way.

After a shoogle of Google, I stumbled upon the YIN fundamental frequency estimator. It looked orders of magnitude more complex than what I had already done with autocorrelation, but it did do something important – it used interpolation to calculate points between the samples. I decided to dive deeper down the DSP rabbit hole, hoping what I'd find on the other side was good enough.
