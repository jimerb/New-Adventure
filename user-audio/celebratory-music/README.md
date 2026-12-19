# Your victory music

For the Yellow Castle pedestal, the game plays **chalice-victory.wav** from this folder. Replace it with any short PCM WAV of the same name to use your own. Other filenames are reserved for future events and stay out of the build.

Refresh the game after changing the file. Return the chalice in Yellow Castle to hear it. The game uses the Sound slider in Settings and fades out any remaining audio when the eight-second scene ends. An empty folder still gives you the full visual celebration.

Git tracks `chalice-victory.wav` and ignores any other tracks here. When preparing a website, deploy the complete `dist` folder. The build includes the selected audio and a small index for the browser. Rebuild after replacing your track.
