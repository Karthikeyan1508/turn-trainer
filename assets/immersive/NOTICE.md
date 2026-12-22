# Third-party notices: @mapplsworld/immersive

This package is Mappls World software under the licence in the file LICENSE beside this one. It includes no
third-party software package or file: every file in it, the shaders and textures inside its bundle included, is
Mappls World's own work, and it depends on no other package.

Acknowledgements. Some of its shaders follow methods and constants that others have published. The code is written
here; no file of another's is included. We credit the sources:

- the sky's transmittance table follows E. Bruneton and F. Neyret, "Precomputed Atmospheric Scattering" (2008). A
  reference implementation of the method is published by E. Bruneton (precomputed_atmospheric_scattering) under the
  first licence below;
- the sky's multiple-scattering table follows S. Hillaire, "A Scalable and Production Ready Sky and Atmosphere
  Rendering Technique" (2020). A reference implementation of the method is published (UnrealEngineSkyAtmosphere)
  under the second licence below;
- the film curve of the display transform uses the constants of K. Narkowicz's fit, "ACES Filmic Tone Mapping Curve"
  (2016), whose author publishes its code as free to use under "public domain CC0 or MIT license";
- the integer hash is "lowbias32" of C. Wellons' hash-prospector, which its repository releases into the public
  domain.

The licences of the two reference implementations follow, each as its own repository publishes it.

## 1. precomputed_atmospheric_scattering (https://github.com/ebruneton/precomputed_atmospheric_scattering)

```
Copyright (c) 2017 Eric Bruneton
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
this list of conditions and the following disclaimer in the documentation
and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors
may be used to endorse or promote products derived from this software without
specific prior written permission.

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

## 2. UnrealEngineSkyAtmosphere (https://github.com/sebh/UnrealEngineSkyAtmosphere)

```
MIT License

Copyright (c) 2020 Epic Games, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
