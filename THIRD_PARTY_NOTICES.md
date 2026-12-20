# Third-party notices

The site ships data and code written by others. npm packages carry their
own licences in `node_modules`; this file lists what is copied into the
repository itself.

## d3-celestial star data

The star chart of the Space home scene (Chart II) is drawn from the star
catalogue of [d3-celestial](https://github.com/ofrohn/d3-celestial) by
Olaf Frohn, under the BSD 3-Clause licence below.

- **What was taken**: stars to magnitude 6, their names and Bayer letters,
  the constellation figures and the Milky Way outlines near the chart, from
  `stars.6.json`, `starnames.json`, `constellations.lines.json` and
  `mw.json`. The extract is `scripts/space-chart/data/catalogue.json`.
- **What is shipped**: `scripts/generate-space-scene.mjs` projects the
  extract into `src/shared/components/parallax/spaceChartGeometry.ts`
  (generated paths in chart units), which the site bundles. No d3-celestial
  code runs on the site.
- **Sources credited by d3-celestial**: positions and magnitudes from XHIP,
  An Extended Hipparcos Compilation (Anderson and Francis, 2012); star
  names from the HD-DM-GC-HR-HIP-Bayer-Flamsteed Cross Index, the
  FK5-SAO-HD-Common Name Cross Index, the General Catalogue of Variable
  Stars, the Third Catalogue of Nearby Stars and Stellarium sky cultures;
  constellation figures from the IAU constellation pages, with
  modifications by Olaf Frohn; the Milky Way outline from the Milky Way
  Outline Catalog by Jose R. Vieira. The full list is in
  `scripts/space-chart/data/LICENSE`.

```text
BSD 3-Clause License

Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of the copyright holder nor the names of its
  contributors may be used to endorse or promote products derived from
  this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
