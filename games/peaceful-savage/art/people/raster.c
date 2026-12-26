// Spreads what is known at the corners of triangles over a picture: gcc -O3 -march=native -shared -fPIC raster.c -o raster.so
#include <math.h>
// uv: corners in pixels (n*3*2), val: n*3*k, out: h*w*k, mask: h*w
void raster(int n, const float *uv, const float *val, int k, int w, int h, float *out, unsigned char *mask) {
  for (int t = 0; t < n; t++) {
    const float *p = uv + t * 6;
    float area = (p[2] - p[0]) * (p[5] - p[1]) - (p[4] - p[0]) * (p[3] - p[1]);
    if (fabsf(area) < 1e-9f) continue;
    float lx = fminf(p[0], fminf(p[2], p[4])), hx = fmaxf(p[0], fmaxf(p[2], p[4]));
    float ly = fminf(p[1], fminf(p[3], p[5])), hy = fmaxf(p[1], fmaxf(p[3], p[5]));
    int x0 = (int)floorf(lx - 1), x1 = (int)ceilf(hx + 1), y0 = (int)floorf(ly - 1), y1 = (int)ceilf(hy + 1);
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= w) x1 = w - 1; if (y1 >= h) y1 = h - 1;
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      float a = x + 0.5f, b = y + 0.5f;
      float w1 = ((a - p[0]) * (p[5] - p[1]) - (p[4] - p[0]) * (b - p[1])) / area;
      float w2 = ((p[2] - p[0]) * (b - p[1]) - (a - p[0]) * (p[3] - p[1])) / area;
      float w0 = 1 - w1 - w2;
      if (w0 < -1e-3f || w1 < -1e-3f || w2 < -1e-3f) continue;
      float *o = out + (y * w + x) * k;
      const float *v = val + t * 3 * k;
      for (int c = 0; c < k; c++) o[c] = w0 * v[c] + w1 * v[k + c] + w2 * v[2 * k + c];
      mask[y * w + x] = 1;
    }
  }
}
