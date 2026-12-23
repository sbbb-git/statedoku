"""Label fitting shared by the map builders."""
from shapely.geometry import box, LineString

def tw(s, fs, k=.56):
    return len(s) * fs * k

def fit_label(main, options, max_fs, avoid=(), min_fs=4, k=.56, lead=1.0):
    """Largest text that fits inside a polygon: (font size, x, y, lines) or None.
    options: lists of lines to try; avoid: boxes (x0, y0, x1, y1) already taken."""
    x0, y0, x1, y1 = main.bounds
    best = None
    room = main.buffer(1)
    for i in sorted(range(1, 20), key=lambda i: abs(i - 10)):   # the middle first: at equal size it wins
        y = y0 + (y1 - y0) * i / 20
        seg = main.intersection(LineString([(x0 - 1, y), (x1 + 1, y)]))
        for z in ([seg] if seg.geom_type == 'LineString' else getattr(seg, 'geoms', [])):
            if z.geom_type != 'LineString' or z.length < 6: continue
            a, b = z.coords[0][0], z.coords[-1][0]
            for t in (.5, .4, .6, .3, .7):
                xm = a + (b - a) * t
                for ls in options:
                    fs = max_fs
                    while fs >= min_fs:
                        w = max(tw(l, fs, k) for l in ls) / 2; h = fs * lead * len(ls) / 2
                        q = (xm - w, y - h, xm + w, y + h)
                        if (best is None or fs > best[0]) and room.contains(box(*q)) and not any(q[0] < v[2] and q[2] > v[0] and q[1] < v[3] and q[3] > v[1] for v in avoid):
                            best = (fs, xm, y, ls); break
                        if best and fs <= best[0]: break
                        fs *= .93
    return best
