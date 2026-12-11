export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
const SH_SKIN = [
    0.96,
    0.86,
    0.84
];
const SH_CLOTH = [
    0.64,
    0.66,
    0.74
];
const SH_FELT = [
    0.62,
    0.62,
    0.7
];
const rad = (d)=>d * Math.PI / 180;
const clamp = (x, a, b)=>Math.max(a, Math.min(b, x));
export const mul = (c, m)=>{
    const n = parseInt(c.slice(1), 16);
    const ch = (v, k)=>Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
    return `#${ch(n >> 16 & 255, m[0])}${ch(n >> 8 & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c, k)=>mul(c, [
        k,
        k,
        k
    ]);
export const mix = (a, b, t)=>{
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    const ch = (s)=>Math.round((A >> s & 255) * (1 - t) + (B >> s & 255) * t).toString(16).padStart(2, "0");
    return `#${ch(16)}${ch(8)}${ch(0)}`;
};
const rnd = (seed, k)=>{
    const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
};
const rotPts = (pts, a, cx, cy)=>pts.map(([x, y])=>[
            cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a),
            cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)
        ]);
const rotAbout = (q, a, c)=>rotPts([
        q
    ], a, c[0], c[1])[0];
const lerp2 = (a, b, t)=>[
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t
    ];
const curve = (a, k, b, n = 10)=>{
    const c = [
        2 * k[0] - (a[0] + b[0]) / 2,
        2 * k[1] - (a[1] + b[1]) / 2
    ], out = [];
    for(let i = 0; i <= n; i++){
        const t = i / n, s = 1 - t;
        out.push([
            s * s * a[0] + 2 * s * t * c[0] + t * t * b[0],
            s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]
        ]);
    }
    return out;
};
export const RIFLEMAN = {
    jacket: "#357650",
    pants: "#3d4440",
    boots: INK,
    hat: "shako",
    belt: "#f1efe6",
    buttons: "#d9dde0",
    rifle: true
};
export const OFFICER = {
    ...RIFLEMAN,
    hat: "shako_tall",
    buttons: "#e8c45a",
    sash: "#c0353a",
    sword: true,
    moustache: "#4a3020",
    rifle: false,
    belt: null,
    build: "stout"
};
export const KID = {
    jacket: "#f08a2c",
    pants: "#3b5b9a",
    boots: "#f4f1ea",
    hat: "cap",
    cap: "#e2453c",
    build: "kid"
};
export const PARENT = {
    jacket: "#7b5ac9",
    pants: "#3b3f52",
    boots: "#5a3b2a",
    hat: "hair",
    hair: "#5a3b2a"
};
export const SKINS = [
    SKIN,
    "#f5c9a0",
    "#ecd0b6",
    "#c99067"
];
export const soldier = (v = 0, extra = {})=>{
    const o = {
        ...RIFLEMAN,
        skin: SKINS[v % 4]
    };
    if (v % 4 === 1) o.moustache = "#4a3426";
    if (v % 4 === 3) o.moustache = "#2a201a";
    return {
        ...o,
        ...extra
    };
};
export const townsfolk = (v = 0)=>{
    const coats = [
        "#3f6fb5",
        "#8c3b4a",
        "#5d7a3a",
        "#b5653f",
        "#2f5f6a",
        "#7b5ac9"
    ];
    const o = {
        jacket: coats[v % 6],
        pants: "#3b3f52",
        boots: "#4a3426",
        skin: SKINS[v % 4]
    };
    return v % 2 ? {
        ...o,
        hat: "bonnet",
        dress: [
            "#d9a441",
            "#c25a7a",
            "#5a8fc2"
        ][v % 3]
    } : {
        ...o,
        hat: "tophat"
    };
};
export class Pen {
    g;
    ol = 12;
    rot = null;
    constructor(g){
        this.g = g;
    }
    P(x, y) {
        if (!this.rot) return [
            x,
            y
        ];
        const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
        return [
            cx + (x - cx) * c - (y - cy) * s + dx,
            cy + (x - cx) * s + (y - cy) * c + dy
        ];
    }
    path(pts, close) {
        const g = this.g;
        g.beginPath();
        pts.forEach((p, i)=>{
            const [x, y] = this.P(p[0], p[1]);
            if (i) g.lineTo(x, y);
            else g.moveTo(x, y);
        });
        if (close) g.closePath();
    }
    poly(pts, fill, ol) {
        const g = this.g, w = ol ?? this.ol;
        this.path(pts, true);
        if (fill) {
            g.fillStyle = fill;
            g.fill();
        }
        if (w) {
            g.lineWidth = w;
            g.strokeStyle = INK;
            g.lineJoin = "round";
            g.stroke();
        }
    }
    ell(cx, cy, rx, ry, fill, ol, a0 = 0, a1 = 360, rot = 0) {
        this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
    }
    line(pts, fill, w, ink = true) {
        const g = this.g;
        g.lineCap = "round";
        g.lineJoin = "round";
        if (ink) {
            this.path(pts, false);
            g.strokeStyle = INK;
            g.lineWidth = w + 2 * this.ol * 0.9;
            g.stroke();
        }
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
    }
    stroke(pts, w, fill = INK) {
        const g = this.g;
        g.lineCap = "round";
        g.lineJoin = "round";
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
    }
    arc(cx, cy, rx, ry, a0, a1, w, fill = INK) {
        const pts = [];
        for(let i = 0; i <= 24; i++)pts.push([
            cx + rx * Math.cos(rad(a0 + (a1 - a0) * i / 24)),
            cy + ry * Math.sin(rad(a0 + (a1 - a0) * i / 24))
        ]);
        this.stroke(pts, w, fill);
    }
    dot(cx, cy, r, fill = INK) {
        const [x, y] = this.P(cx, cy);
        this.g.beginPath();
        this.g.arc(x, y, r, 0, Math.PI * 2);
        this.g.fillStyle = fill;
        this.g.fill();
    }
    clip(pts, fn) {
        const g = this.g;
        g.save();
        this.path(pts, true);
        g.clip();
        fn();
        g.restore();
    }
    shadedFill(pts, base, shadow, light, R, shift = 0.45, r0 = 1.05, r1 = 1.25) {
        const g = this.g, n = pts.length;
        let cx = 0, cy = 0;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
        }
        const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
        const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
        gr.addColorStop(0, base);
        gr.addColorStop(r0 / r1, base);
        gr.addColorStop(1, shadow);
        this.path(pts, true);
        g.fillStyle = gr;
        g.fill();
    }
    gradFill(pts, base, shadow, light, flat = 0.22) {
        const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
        let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
            const d = x * dx + y * dy;
            lo = Math.min(lo, d);
            hi = Math.max(hi, d);
        }
        const dc = cx * dx + cy * dy;
        const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
        const gr = g.createLinearGradient(ax, ay, bx, by);
        gr.addColorStop(0, base);
        gr.addColorStop(flat, base);
        gr.addColorStop(1, shadow);
        this.path(pts, true);
        g.fillStyle = gr;
        g.fill();
    }
    inkRing(pts, w0, thick, k = 0.45, col = INK) {
        const n = pts.length;
        let cx = 0, cy = 0;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
        }
        const out = [], inn = [];
        pts.forEach((q, i)=>{
            const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
            let nx = b[1] - a[1], ny = a[0] - b[0];
            const l = Math.hypot(nx, ny) || 1;
            nx /= l;
            ny /= l;
            const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
            out.push([
                q[0] + nx * h,
                q[1] + ny * h
            ]);
            inn.push([
                q[0] - nx * h,
                q[1] - ny * h
            ]);
        });
        const g = this.g;
        const trace = (r)=>{
            r.forEach(([x0, y0], i)=>{
                const [x, y] = this.P(x0, y0);
                if (i) g.lineTo(x, y);
                else g.moveTo(x, y);
            });
            g.closePath();
        };
        g.beginPath();
        trace(out);
        trace(inn.reverse());
        g.fillStyle = col;
        g.fill("evenodd");
    }
    band(pts, fill, w, rim, cap = "butt") {
        const g = this.g;
        g.lineCap = cap;
        g.lineJoin = "round";
        this.path(pts, false);
        g.strokeStyle = INK;
        g.lineWidth = w + 2 * rim;
        g.stroke();
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
        g.lineCap = "round";
    }
}
const ellPts = (cx, cy, rx, ry, a0 = 0, a1 = 360, rot = 0, n = 48)=>{
    const r = rad(rot), pts = [];
    for(let i = 0; i <= n; i++){
        const a = rad(a0 + (a1 - a0) * i / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
        pts.push([
            cx + x * Math.cos(r) - y * Math.sin(r),
            cy + x * Math.sin(r) + y * Math.cos(r)
        ]);
    }
    return pts;
};
const rrect = (x0, y0, x1, y1, r, n = 8)=>{
    const pts = [];
    for (const [cx, cy, a] of [
        [
            x1 - r,
            y0 + r,
            -90
        ],
        [
            x1 - r,
            y1 - r,
            0
        ],
        [
            x0 + r,
            y1 - r,
            90
        ],
        [
            x0 + r,
            y0 + r,
            180
        ]
    ])for(let i = 0; i <= n; i++)pts.push([
        cx + r * Math.cos(rad(a + 90 * i / n)),
        cy + r * Math.sin(rad(a + 90 * i / n))
    ]);
    return pts;
};
const taper = (p, a, b, wa, wb, col = INK)=>{
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    p.poly([
        [
            a[0] + nx * wa / 2,
            a[1] + ny * wa / 2
        ],
        [
            b[0] + nx * wb / 2,
            b[1] + ny * wb / 2
        ],
        [
            b[0] - nx * wb / 2,
            b[1] - ny * wb / 2
        ],
        [
            a[0] - nx * wa / 2,
            a[1] - ny * wa / 2
        ]
    ], col, 0);
    p.dot(a[0], a[1], wa / 2, col);
    p.dot(b[0], b[1], wb / 2, col);
};
export const blobPts = (cx, cy, B, n = 72)=>{
    const ph = [
        rnd(B.seed, 11),
        rnd(B.seed, 12),
        rnd(B.seed, 13)
    ].map((v)=>v * Math.PI * 2);
    const pts = [];
    for(let i = 0; i < n; i++){
        const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
        let X = Math.sign(c) * Math.abs(c) ** e;
        const Y = Math.sign(s) * Math.abs(s) ** e;
        X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
        const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
        const x = B.a * X * r, y = B.b * Y * r;
        pts.push([
            cx + x * Math.cos(B.rot) - y * Math.sin(B.rot),
            cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)
        ]);
    }
    return pts;
};
export const headBlob = (seed, a = 118, facing = 0)=>({
        a,
        b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
        nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5),
        nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
        egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
        asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
        rot: rad(8 * (rnd(seed, 7) - 0.5)),
        noise: 0.008,
        seed
    });
export const thickAngle = (light)=>Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);
const FACE = {
    neutral: {
        eye: [
            "lid",
            "lid"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "dash"
    },
    stern: {
        eye: [
            "lid",
            "lid"
        ],
        brow: [
            3,
            -2
        ],
        mouth: "frown"
    },
    grin: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -3,
            -3
        ],
        mouth: "grin"
    },
    laugh: {
        eye: [
            "squeeze",
            "squeeze"
        ],
        brow: [
            -4,
            -4
        ],
        mouth: "laugh"
    },
    whistle: {
        eye: [
            "dash",
            "dash"
        ],
        brow: [
            -2,
            -4
        ],
        mouth: "o"
    },
    nervous: {
        eye: [
            "small",
            "small"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "wave"
    },
    shock: {
        eye: [
            "shock",
            "shock"
        ],
        brow: [
            -7,
            -6
        ],
        mouth: "O"
    },
    relief: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -2,
            1
        ],
        mouth: "smileWide"
    },
    relief_open: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -2,
            1
        ],
        mouth: "grin"
    },
    dazed: {
        eye: [
            "spiral",
            "spiral"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "wave"
    },
    pained: {
        eye: [
            "squeeze",
            "lid"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "teeth"
    },
    smile: {
        eye: [
            "dot",
            "dot"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "smirk"
    },
    smile_closed: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "smile"
    },
    lick: {
        eye: [
            "dot",
            "dot"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "lick"
    }
};
const halfLid = (k)=>k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k;
const eyeKind = (k, lid)=>lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b)=>b === true ? 1 : Number(b) || 0;
const eye = (p, kind, x, ey, u, side, look, skin)=>{
    const lx = x + look * 3 * u, lw = 3.8 * u;
    switch(kind){
        case "dot":
            p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0);
            break;
        case "small":
            p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0);
            break;
        case "lid":
            p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180);
            p.stroke([
                [
                    x - 9 * u,
                    ey - u
                ],
                [
                    x + 9 * u,
                    ey - u
                ]
            ], lw);
            break;
        case "slit":
            p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180);
            p.stroke([
                [
                    x - 9 * u,
                    ey
                ],
                [
                    x + 9 * u,
                    ey
                ]
            ], lw);
            break;
        case "happy":
            p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw);
            break;
        case "dash":
            p.stroke([
                [
                    x - 8.5 * u,
                    ey
                ],
                [
                    x + 8.5 * u,
                    ey
                ]
            ], lw);
            break;
        case "squeeze":
            p.stroke([
                [
                    x + 6 * u * side,
                    ey - 5 * u
                ],
                [
                    x - 6 * u * side,
                    ey
                ],
                [
                    x + 6 * u * side,
                    ey + 5 * u
                ]
            ], lw);
            break;
        case "shock":
        case "shockHalf":
            p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u);
            p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
            if (kind === "shockHalf") {
                p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360);
                p.stroke([
                    [
                        x - 11 * u,
                        ey
                    ],
                    [
                        x + 11 * u,
                        ey
                    ]
                ], 2.6 * u);
            }
            break;
        default:
            {
                const s = [];
                for(let t = 1; t < 15; t++)s.push([
                    x + Math.cos(t * 0.9) * t * 0.55 * u,
                    ey + Math.sin(t * 0.9) * t * 0.55 * u
                ]);
                p.stroke(s, 2.4 * u);
            }
    }
};
const dmouth = (p, mx, y, rx, ry, u, tongue = false)=>{
    p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
    p.clip([
        [
            mx - rx,
            y
        ],
        [
            mx + rx,
            y
        ],
        [
            mx + rx,
            y + 3 * u
        ],
        [
            mx - rx,
            y + 3 * u
        ]
    ], ()=>p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
    if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
    p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};
const mouth = (p, kind, mx, my, u, k = 1)=>{
    const mw = 4 * u;
    switch(kind){
        case "dash":
            p.stroke([
                [
                    mx - 5.5 * u * k,
                    my
                ],
                [
                    mx + 5.5 * u * k,
                    my - 0.8 * u
                ]
            ], mw);
            break;
        case "frown":
            p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw);
            break;
        case "smirk":
            p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw);
            break;
        case "smile":
            p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw);
            break;
        case "smileWide":
            p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw);
            break;
        case "grin":
            dmouth(p, mx, my - u, 12 * u * k, 8 * u, u);
            break;
        case "laugh":
            dmouth(p, mx, my, 16 * u * k, 11 * u, u, true);
            break;
        case "o":
            p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u);
            break;
        case "O":
            p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u);
            break;
        case "wave":
            {
                const s = [];
                for(let i = 0; i <= 12; i++)s.push([
                    mx - 9 * u * k + i * 1.5 * u * k,
                    my + 1.5 * u * Math.sin(i * 1.3)
                ]);
                p.stroke(s, 3 * u);
                break;
            }
        case "teeth":
            p.poly([
                [
                    mx - 12 * u * k,
                    my - 4 * u
                ],
                [
                    mx + 12 * u * k,
                    my - 4 * u
                ],
                [
                    mx + 11 * u * k,
                    my + 4 * u
                ],
                [
                    mx - 11 * u * k,
                    my + 4 * u
                ]
            ], WHITE, 3 * u);
            for (const j of [
                -1,
                0,
                1
            ])p.stroke([
                [
                    mx + j * 6 * u * k,
                    my - 4 * u
                ],
                [
                    mx + j * 6 * u * k,
                    my + 4 * u
                ]
            ], 1.5 * u);
            break;
        case "lick":
            p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw);
            p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u);
            break;
    }
};
const faceFront = (p, cx, cy, W, expr, facing, look, lid, brim, skin, moustache, stout = false)=>{
    const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
    const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
    for (const side of [
        -1,
        1
    ]){
        const x = fx + side * ex;
        const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
        eye(p, kind, x, ey, u, side, look, skin);
        const [dI, dO] = F.brow, by = ey - (brim ? 17 : 20) * u;
        if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
        else taper(p, [
            x - side * 8.5 * u,
            by + dI * u
        ], [
            x + side * 8.5 * u,
            by + dO * u
        ], 5 * u, 2.5 * u);
    }
    const mx = cx + 8 * u * facing, my = cy + 20 * u;
    mouth(p, F.mouth, mx, my, u);
    if (moustache) for (const s of [
        -1,
        1
    ])taper(p, [
        mx + s * 1.5 * u,
        cy + 12.5 * u
    ], [
        mx + s * (stout ? 19 : 15) * u,
        cy + (stout ? 10.5 : 15) * u
    ], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
    if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};
const faceSide = (p, hx, hy, W, expr, lid, brim, skin, moustache, stout = false)=>{
    const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
    const kind = eyeKind(F.eye[1], lid);
    eye(p, kind, ex, ey, u, 1, 0.6, skin);
    const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
    if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
    else taper(p, [
        ex + 8 * u,
        by + dI * u
    ], [
        ex - 7 * u,
        by - u + dO * u
    ], 5 * u, 2.5 * u);
    p.stroke([
        [
            hx + 44 * u,
            hy + 4 * u
        ],
        [
            hx + 47.5 * u,
            hy + 9 * u
        ],
        [
            hx + 43 * u,
            hy + 10 * u
        ]
    ], 3 * u);
    mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
    if (moustache) taper(p, [
        hx + 41 * u,
        hy + 13.5 * u
    ], [
        hx + 25 * u,
        hy + (stout ? 11.5 : 16) * u
    ], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
    if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
const hatBehind = (p, o, H, cx, hc, light, thick, ow, side)=>{
    if (o.hat !== "bonnet") return;
    const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, {
        ...H,
        a: H.a * 1.17,
        b: H.b * 1.13,
        asym: 0,
        egg: 0.04,
        seed: H.seed + 3
    });
    p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
    p.inkRing(bb, ow * 0.85, thick);
};
const hatOn = (p, o, hp, H, cx, hc, light, seed, facing, side)=>{
    const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
    const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5));
    const R = (pts)=>rotPts(pts, a, cx, hc);
    const sag = (yb, wb)=>{
        const base = [];
        for(let i = 0; i <= 12; i++){
            const t = i / 12;
            base.push([
                cx + wb * (2 * t - 1),
                yb + 3 * u * (1 - (2 * t - 1) ** 2)
            ]);
        }
        return base;
    };
    if (o.hat === "shako" || o.hat === "shako_tall") {
        const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
        const body = R([
            ...sag(yb, wb).reverse(),
            [
                cx - wt,
                yb - ht
            ],
            [
                cx + wt,
                yb - ht
            ]
        ]);
        p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
        if (tall) p.clip(body, ()=>p.band(R([
                [
                    cx - wt - 5 * u,
                    yb - ht + 0.07 * HH
                ],
                [
                    cx + wt + 5 * u,
                    yb - ht + 0.07 * HH
                ]
            ]), "#e8c45a", 0.06 * HH, 1.5 * u));
        p.poly(body, null, ow);
        const deg = a * 180 / Math.PI;
        if (side) {
            p.poly(R([
                [
                    cx + 36 * u,
                    yb - 1 * u
                ],
                [
                    cx + 60 * u,
                    yb + 8 * u
                ],
                [
                    cx + 34 * u,
                    yb + 6 * u
                ]
            ]), "#16171b", 2.5 * u);
            const [tx, ty] = R([
                [
                    cx + 24 * u,
                    yb - ht - 6 * u
                ]
            ])[0];
            p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
        } else {
            const [px, py] = R([
                [
                    cx + 3 * u * facing,
                    yb + 3 * u
                ]
            ])[0];
            p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg);
            const [bx, by] = R([
                [
                    cx,
                    yb - 0.45 * ht
                ]
            ])[0];
            p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg);
            p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
            const [tx, ty] = R([
                [
                    cx,
                    yb - ht - 6 * u
                ]
            ])[0];
            p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
        }
    } else if (o.hat === "cap" || o.hat === "hair") {
        const cut = crown + (o.hat === "cap" ? 0.3 : 0.42) * HH;
        const keep = (x, y)=>y < cut || side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b;
        const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i)=>keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
        const arc = [
            ...hp.slice(startIdx),
            ...hp.slice(0, startIdx)
        ].filter(([x, y])=>keep(x, y)).map(([x, y])=>[
                cx + (x - cx) * 1.03,
                hc + (y - hc) * 1.03
            ]);
        if (arc.length < 3) return;
        if (o.hat === "hair") {
            const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
            for(let i = 1; i < 6; i++)arc.push([
                x0 + (x1 - x0) * i / 6,
                y0 + (y1 - y0) * i / 6 + (i % 2 ? 4 * u : 0)
            ]);
        }
        const col = o.hat === "cap" ? o.cap : o.hair;
        p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
        p.poly(arc, null, ow);
        if (o.hat === "hair") {
            const s = side ? -1 : facing || 1;
            p.stroke([
                [
                    cx + s * 10 * u,
                    cut - 30 * u
                ],
                [
                    cx + s * 2 * u,
                    cut - 12 * u
                ]
            ], 1.2 * u);
        }
        if (o.hat === "cap") {
            const deg = a * 180 / Math.PI;
            if (side) p.poly(R([
                [
                    cx + 40 * u,
                    cut - 2 * u
                ],
                [
                    cx + 74 * u,
                    cut + 4 * u
                ],
                [
                    cx + 40 * u,
                    cut + 6 * u
                ]
            ]), shade(col, 0.8), ow);
            else {
                const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([
                    [
                        cx + s * 4 * u,
                        cut + 1.5 * u
                    ]
                ])[0];
                p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
            }
        }
    } else if (o.hat === "tophat") {
        const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
        const body = R([
            ...sag(yb, wb).reverse(),
            [
                cx - wt,
                yb - ht
            ],
            [
                cx + wt,
                yb - ht
            ]
        ]);
        p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
        p.clip(body, ()=>p.band(R([
                [
                    cx - wt - 4 * u,
                    yb - 0.13 * HH
                ],
                [
                    cx + wt + 4 * u,
                    yb - 0.13 * HH
                ]
            ]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
        p.poly(body, null, ow);
        const [bx, by] = R([
            [
                cx,
                yb + 1 * u
            ]
        ])[0];
        p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, a * 180 / Math.PI);
    } else if (o.hat === "bonnet") {
        const [bx, by] = R([
            [
                cx + (side ? 6 * u : 0),
                crown + 0.16 * HH
            ]
        ])[0];
        p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
        p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
        const cy = hc + H.b * 0.98;
        p.stroke([
            [
                cx - 14 * u,
                cy - 4 * u
            ],
            [
                cx,
                cy + 2 * u
            ],
            [
                cx + 14 * u,
                cy - 4 * u
            ]
        ], 2 * u, BONNET_BRIM);
    }
};
const BUILD = {
    adult: {
        a: 118,
        torso: 1.1,
        legs: 1.4,
        tw: 0.8
    },
    stout: {
        a: 118,
        torso: 1.15,
        legs: 1.32,
        tw: 0.92
    },
    kid: {
        a: 112,
        torso: 0.85,
        legs: 1.0,
        tw: 0.72
    }
};
const footStroke = (p, a, b, w, col)=>{
    if (col !== INK) p.stroke([
        a,
        b
    ], w + 3, INK);
    p.stroke([
        a,
        b
    ], w, col);
};
export const bodyFront = (p, o, opts)=>{
    const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave, light = DEF_LIGHT, facing = 0, seed = 1 } = opts;
    const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
    const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
    const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
    const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
    const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
    const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
    const thick = thickAngle(light), ow = 5 * u;
    const legCol = mix(o.pants, INK, 0.55), armCol = mix(o.jacket, INK, 0.5), footCol = o.boots;
    const legW = 5.8 * u, footW = 7.5 * u;
    p.rot = null;
    if (mode === "sit") {
        for (const side of [
            -1,
            1
        ]){
            const h = [
                300 + side * 15 * u,
                hipY
            ], k = [
                300 + side * 36 * u,
                hipY + 0.2 * HH
            ], f = [
                300 + side * 44 * u,
                sole - 8 * u
            ];
            p.stroke(curve(h, k, f), legW, legCol);
            footStroke(p, [
                f[0] - side * 2 * u,
                f[1]
            ], [
                f[0] + side * 12 * u,
                f[1] - 5 * u
            ], footW, footCol);
        }
    } else if (mode === "fall") {
        const legs = [
            [
                [
                    300 - 15 * u,
                    hipY
                ],
                [
                    300 - 46 * u,
                    hipY + 0.5 * HH
                ],
                [
                    300 - 70 * u,
                    hipY + 0.72 * HH
                ]
            ],
            [
                [
                    300 + 15 * u,
                    hipY
                ],
                [
                    300 + 50 * u,
                    hipY + 0.45 * HH
                ],
                [
                    300 + 76 * u,
                    hipY + 0.22 * HH
                ]
            ]
        ];
        legs.forEach(([h, k, f], i)=>{
            p.stroke(curve(h, k, f), legW, legCol);
            footStroke(p, f, [
                f[0] + (i ? 14 : -14) * u,
                f[1] + (i ? -6 : 4) * u
            ], footW, footCol);
        });
    } else if (o.dress) {
        for (const side of [
            -1,
            1
        ]){
            const fx = 300 + side * 12 * u, fy = sole - 4 * u;
            p.stroke([
                [
                    fx,
                    sole - 0.4 * HH
                ],
                [
                    fx + side * u,
                    fy
                ]
            ], legW, legCol);
            footStroke(p, [
                fx - side * 3 * u,
                fy
            ], [
                fx + side * 12 * u,
                fy + u
            ], footW, footCol);
        }
    } else {
        const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
        for (const [side, ph] of [
            [
                -1,
                0
            ],
            [
                1,
                0.5
            ]
        ]){
            const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
            const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
            const k = [
                (hx + fx) / 2 + side * (1.5 * u + up * 0.16),
                (hipY + fy) / 2 - up * 0.08
            ];
            p.stroke(curve([
                hx,
                hipY
            ], k, [
                fx,
                fy
            ]), legW, legCol);
            footStroke(p, [
                fx - side * 3 * u,
                fy
            ], [
                fx + side * 13 * u,
                fy + 0.5 * u
            ], footW, footCol);
        }
    }
    const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
    const A = tilt + sway;
    p.rot = A ? [
        rad(A),
        300,
        hipY
    ] : null;
    const dress = !!o.dress && mode !== "sit" && mode !== "fall";
    const T = {
        a: Bd.tw / 2 * W / 1.06,
        b: 0.5 * (torsoBot - (chin - 0.25 * HH)),
        nTop: 2.2,
        nBot: 2.6,
        egg: o.build === "stout" ? 0.17 : 0.12,
        asym: 0.04 * facing,
        rot: 0,
        noise: 0.006,
        seed: seed + 7
    };
    const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
    const sh = (side)=>[
            tcx + side * 0.85 * T.a,
            chin + 0.12 * HH
        ];
    const hang = (side, fwd)=>{
        const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
        const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
        return [
            S,
            [
                ex,
                S[1] + 0.48 * HH
            ],
            [
                hx,
                chin + 1.04 * HH - Math.abs(fwd) * 9 * u
            ]
        ];
    };
    const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
    const R0 = [
        300 + 47 * u,
        torsoBot + 0.12 * HH
    ], R1 = [
        300 + 64 * u,
        crown - 0.32 * HH
    ];
    const rifle = !!o.rifle && (mode === "march" || mode === "stand" || mode === "stroll");
    const arms = [];
    if (mode === "sit") for (const side of [
        -1,
        1
    ])arms.push({
        pts: [
            sh(side),
            [
                tcx + side * (1.1 * T.a + 6 * u),
                sh(side)[1] + 0.4 * HH
            ],
            [
                tcx + side * (1.2 * T.a + 10 * u),
                torsoBot + 0.04 * HH
            ]
        ],
        front: false
    });
    else if (mode === "fall") for (const side of [
        -1,
        1
    ])arms.push({
        pts: [
            sh(side),
            [
                tcx + side * (1.15 * T.a + 12 * u),
                sh(side)[1] - 0.25 * HH
            ],
            [
                tcx + side * (1.3 * T.a + 24 * u),
                sh(side)[1] - 0.68 * HH
            ]
        ],
        front: false
    });
    else {
        arms.push({
            pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw),
            front: false
        });
        if (rifle) {
            const G = lerp2(R0, R1, 0.1);
            arms.push({
                pts: [
                    sh(1),
                    [
                        tcx + 1.12 * T.a + 5 * u,
                        sh(1)[1] + 0.45 * HH
                    ],
                    G
                ],
                front: false
            });
        } else if (wave !== undefined) {
            const S = sh(1);
            arms.push({
                pts: [
                    S,
                    [
                        tcx + 1.1 * T.a + 10 * u + 3 * u * wave,
                        S[1] - 0.22 * HH
                    ],
                    [
                        tcx + 1.18 * T.a + 16 * u + 12 * u * wave,
                        S[1] - 0.6 * HH
                    ]
                ],
                front: false
            });
        } else if (prop === "icecream") {
            const S = sh(1);
            arms.push({
                pts: [
                    S,
                    [
                        tcx + 1.05 * T.a + 4 * u,
                        S[1] + 0.45 * HH
                    ],
                    [
                        tcx + 0.5 * T.a,
                        S[1] + 0.4 * HH
                    ]
                ],
                front: true
            });
        } else if (Array.isArray(prop)) {
            const S = sh(1), k = clamp(prop[1], 0, 1);
            const E = lerp2([
                tcx + 1.1 * T.a + 10 * u,
                S[1] - 0.15 * HH
            ], [
                tcx + 1.2 * T.a + 10 * u,
                S[1] + 0.3 * HH
            ], k);
            const Hd = lerp2([
                tcx + 1.15 * T.a + 14 * u,
                S[1] - 0.55 * HH
            ], [
                tcx + 1.45 * T.a + 22 * u,
                S[1] + 0.35 * HH
            ], k);
            arms.push({
                pts: [
                    S,
                    E,
                    Hd
                ],
                front: true
            });
        } else arms.push({
            pts: hang(1, sw),
            front: false
        });
    }
    const drawArm = (a)=>{
        p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
        p.dot(a.pts[2][0], a.pts[2][1], 5.5 * u);
    };
    if (rifle) {
        p.band([
            R0,
            R1
        ], "#7a4b2a", 5 * u, 1.5 * u, "round");
        p.band([
            lerp2(R0, R1, 0.6),
            R1
        ], "#8d949c", 2.4 * u, 1.2 * u, "round");
    }
    if (o.sword && mode !== "sit") {
        const s0 = [
            tcx - 0.75 * T.a,
            torsoBot - 0.2 * HH
        ];
        p.band([
            s0,
            [
                s0[0] - Math.sin(rad(25)) * 0.8 * HH,
                s0[1] + Math.cos(rad(25)) * 0.8 * HH
            ]
        ], "#c9ccd2", 3 * u, 1.2 * u, "round");
    }
    for (const a of arms)if (!a.front) drawArm(a);
    if (dress) {
        const D = {
            a: 0.5 * W * 0.98,
            b: 0.5 * (sole - 0.35 * HH - (chin - 0.2 * HH)),
            nTop: 2.0,
            nBot: 3.0,
            egg: 0.35,
            asym: 0.03 * facing,
            rot: 0,
            noise: 0.006,
            seed: seed + 9
        };
        const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
        p.gradFill(dp, o.dress, mul(o.dress, SH_CLOTH), light);
        p.inkRing(dp, ow, thick);
        const Sw = {
            a: 0.37 * W,
            b: 0.3 * HH,
            nTop: 2.2,
            nBot: 2.4,
            egg: 0.1,
            asym: 0,
            rot: 0,
            noise: 0.006,
            seed: seed + 8
        };
        const sp = blobPts(300, chin + 0.12 * HH, Sw);
        p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
        p.inkRing(sp, ow * 0.9, thick);
    } else {
        p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
        p.clip(tp, ()=>{
            if (o.belt) {
                for (const s of [
                    -1,
                    1
                ])p.band([
                    [
                        tcx - s * 0.75 * T.a,
                        chin - 0.05 * HH
                    ],
                    [
                        tcx + s * 0.8 * T.a,
                        torsoBot - 0.1 * HH
                    ]
                ], o.belt, 5.5 * u, 1.8 * u);
                const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
                p.poly([
                    [
                        xc - 3.5 * u,
                        yc - 3.5 * u
                    ],
                    [
                        xc + 3.5 * u,
                        yc - 3.5 * u
                    ],
                    [
                        xc + 3.5 * u,
                        yc + 3.5 * u
                    ],
                    [
                        xc - 3.5 * u,
                        yc + 3.5 * u
                    ]
                ], "#d9dde0", 1.5 * u);
            }
            if (o.sash) p.band([
                [
                    tcx - 1.3 * T.a,
                    torsoBot - 0.32 * HH
                ],
                [
                    tcx + 1.3 * T.a,
                    torsoBot - 0.32 * HH
                ]
            ], o.sash, 0.13 * HH, 1.8 * u);
            for(let i = 0; i < 4; i++){
                const y = chin + 0.12 * HH + i * 0.2 * HH;
                if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
                p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK);
                p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
            }
        });
        if (o.sash) {
            const s = facing || 1;
            p.poly([
                [
                    tcx + s * 0.55 * T.a,
                    torsoBot - 0.3 * HH
                ],
                [
                    tcx + s * 0.75 * T.a,
                    torsoBot + 0.05 * HH
                ],
                [
                    tcx + s * 0.45 * T.a,
                    torsoBot + 0.02 * HH
                ]
            ], o.sash, 1.6 * u);
        }
        p.inkRing(tp, ow, thick);
    }
    for (const a of arms)if (a.front) {
        drawArm(a);
        const [hx, hy] = a.pts[2];
        if (prop === "icecream") {
            p.poly([
                [
                    hx - 8 * u,
                    hy - 12 * u
                ],
                [
                    hx + 8 * u,
                    hy - 12 * u
                ],
                [
                    hx,
                    hy + 7 * u
                ]
            ], "#e0a35a", 1.8 * u);
            p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
            p.dot(hx, hy, 5.5 * u);
        } else if (Array.isArray(prop)) {
            const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
            const Rh = (pts)=>rotPts(pts, ang, hx, hy);
            p.band(Rh([
                [
                    hx,
                    hy + 12 * u
                ],
                [
                    hx,
                    hy - 44 * u
                ]
            ]), "#8a5a34", 5 * u, 1.5 * u, "round");
            p.poly(Rh([
                [
                    hx - 12 * u,
                    hy - 58 * u
                ],
                [
                    hx + 20 * u,
                    hy - 58 * u
                ],
                [
                    hx + 20 * u,
                    hy - 42 * u
                ],
                [
                    hx - 12 * u,
                    hy - 42 * u
                ]
            ]), "#7d848c", 2.2 * u);
            p.dot(hx, hy, 5.5 * u);
        }
    }
    if (prop === "shako") {
        const [hx, hy] = arms[0].pts[2];
        p.poly([
            [
                hx - 14 * u,
                hy + 3 * u
            ],
            [
                hx + 14 * u,
                hy + 3 * u
            ],
            [
                hx + 16 * u,
                hy + 30 * u
            ],
            [
                hx - 16 * u,
                hy + 30 * u
            ]
        ], "#3a3d47", 2.2 * u);
        p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
        p.dot(hx, hy, 5.5 * u);
    }
    const Ah = A + headTilt, [cpx, cpy] = rotAbout([
        300,
        chin
    ], rad(A), [
        300,
        hipY
    ]);
    p.rot = Ah ? [
        rad(Ah),
        300,
        chin,
        cpx - 300,
        cpy - chin
    ] : null;
    hatBehind(p, o, H, 300, hc, light, thick, ow, false);
    const hp = blobPts(300, hc, H);
    p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
    p.inkRing(hp, ow, thick);
    hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
    const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
    faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, o.build === "stout");
    p.rot = null;
};
const ik = (hip, ank, l1, l2)=>{
    const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
    const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
    return [
        hip[0] + l1 * Math.cos(k),
        hip[1] + l1 * Math.sin(k)
    ];
};
const SWING_HIP = 733;
export const bodySide = (p, o, opts)=>{
    const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
    const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
    const H = {
        ...headBlob(seed, Bd.a, 1),
        asym: 0.12,
        rot: rad(3 + 3 * (rnd(seed, 7) - 0.5))
    };
    const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
    const thick = thickAngle(light), ow = 5 * u;
    const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
    const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), footCol = o.boots;
    const legs = [];
    let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
    if (mode === "march") {
        const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
        const st = (ph)=>{
            const c = ((phase + ph) % 1 + 1) % 1;
            if (c < 0.5) {
                const s = c / 0.5;
                return {
                    x: S / 2 - S * s,
                    h: 0,
                    stance: true,
                    s
                };
            }
            const s = (c - 0.5) / 0.5;
            return {
                x: -S / 2 + S * s - S / Math.PI * Math.sin(2 * Math.PI * s),
                h: liftH * Math.sin(Math.PI * s),
                stance: false,
                s
            };
        };
        const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
        const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
        hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
        for (const [L, near] of [
            [
                fL,
                false
            ],
            [
                nL,
                true
            ]
        ])legs.push({
            ank: [
                300 + L.x,
                ankY - L.h
            ],
            pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)),
            near
        });
        lean = 4 + 3 * Math.cos(2 * two * phase);
        nearFwd = nL.x / (S / 2);
    } else if (mode === "push") {
        hipY = ankY - 0.87 * legLen;
        legs.push({
            ank: [
                300 - 0.5 * legLen,
                ankY
            ],
            pitch: rad(-8),
            near: false
        }, {
            ank: [
                300 + 0.32 * legLen,
                ankY
            ],
            pitch: 0,
            near: true
        });
        lean = 14 * pose;
    } else if (mode === "swing") {
        hipY = SWING_HIP;
        const a = rad(60 * pose);
        for (const [dx, near] of [
            [
                -6,
                false
            ],
            [
                0,
                true
            ]
        ]){
            const knee = [
                300 + l1 * 0.98 + dx * u,
                hipY + 6 * u
            ];
            legs.push({
                ank: [
                    knee[0] + l2 * Math.sin(a),
                    knee[1] + l2 * Math.cos(a)
                ],
                pitch: -a * 0.5,
                near
            });
        }
    } else {
        legs.push({
            ank: [
                300 - 4 * u,
                ankY
            ],
            pitch: 0,
            near: false
        }, {
            ank: [
                300 + 4 * u,
                ankY
            ],
            pitch: 0,
            near: true
        });
    }
    const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip = [
        300,
        hipY
    ];
    p.rot = null;
    for (const L of legs){
        const knee = mode === "swing" ? [
            300 + l1 * 0.98 + (L.near ? 0 : -6 * u),
            hipY + 6 * u
        ] : ik(hip, L.ank, l1, l2);
        const hp0 = [
            300 + (L.near ? 0 : -5 * u),
            hipY
        ];
        p.stroke([
            hp0,
            knee,
            L.ank
        ], 5.8 * u, L.near ? nearCol : farCol);
        const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
        footStroke(p, [
            L.ank[0] - 3 * u * c,
            L.ank[1] - 3 * u * s
        ], [
            L.ank[0] + 13 * u * c,
            L.ank[1] + 13 * u * s + 0.5 * u
        ], 7.5 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
    }
    p.rot = lean ? [
        rad(lean),
        300,
        hipY
    ] : null;
    const T = {
        a: (o.build === "stout" ? 0.36 : 0.31) * W,
        b: 0.5 * (torsoBot - (chin - 0.25 * HH)),
        nTop: 2.2,
        nBot: 2.5,
        egg: 0.1,
        asym: 0.06,
        rot: 0,
        noise: 0.006,
        seed: seed + 7
    };
    const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
    const armCol = mix(o.jacket, INK, 0.5), farArm = mix(o.jacket, INK, 0.68);
    const S = [
        tcx + 0.05 * T.a,
        chin + 0.14 * HH
    ], aLen = 0.95 * HH;
    const swingArm = (ang)=>{
        const e = [
            S[0] + Math.sin(ang) * aLen * 0.5,
            S[1] + Math.cos(ang) * aLen * 0.5
        ], a2 = ang + rad(16) * Math.sign(ang || 1);
        return [
            S,
            e,
            [
                e[0] + Math.sin(a2) * aLen * 0.5,
                e[1] + Math.cos(a2) * aLen * 0.5
            ]
        ];
    };
    const rifle = !!o.rifle && (mode === "march" || mode === "stand");
    const B0 = [
        tcx + 0.72 * T.a,
        chin + 0.58 * HH
    ], B1 = [
        tcx - 0.95 * T.a - 22 * u,
        crown - 0.4 * HH
    ];
    let near, far;
    if (mode === "swing") {
        near = [
            S,
            [
                S[0] + 12 * u,
                S[1] - 0.16 * HH
            ],
            [
                300 + 6 * u,
                chin - 0.3 * HH
            ]
        ];
        far = [
            S,
            [
                S[0] + 8 * u,
                S[1] - 0.18 * HH
            ],
            [
                300 + 2 * u,
                chin - 0.36 * HH
            ]
        ];
    } else if (mode === "push") {
        const reach = 0.55 * HH + 0.45 * HH * pose;
        let hN = [
            S[0] + reach,
            S[1] + 0.06 * HH
        ];
        if (opts.hand) {
            const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
            const tg = [
                300 + dx * Math.cos(th) - dy * Math.sin(th),
                hipY + dx * Math.sin(th) + dy * Math.cos(th)
            ];
            hN = [
                hN[0] + (tg[0] - hN[0]) * pose,
                hN[1] + (tg[1] - hN[1]) * pose
            ];
        }
        near = [
            S,
            [
                (S[0] + hN[0]) / 2,
                (S[1] + hN[1]) / 2 + 0.06 * HH
            ],
            hN
        ];
        far = [
            S,
            [
                (S[0] + hN[0]) / 2 - 4 * u,
                (S[1] + hN[1]) / 2 - 0.02 * HH
            ],
            [
                hN[0] - 6 * u,
                hN[1] - 0.08 * HH
            ]
        ];
    } else if (rifle) {
        near = [
            S,
            [
                S[0] - 4 * u,
                S[1] + 0.42 * HH
            ],
            B0
        ];
        far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0);
    } else {
        near = swingArm(rad(-30) * nearFwd);
        far = mode === "march" ? swingArm(rad(30) * nearFwd) : null;
    }
    if (far) {
        p.stroke(curve(far[0], far[1], far[2]), 5.2 * u, farArm);
        p.dot(far[2][0], far[2][1], 5.5 * u);
    }
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.clip(tp, ()=>{
        if (o.belt) p.band([
            [
                tcx - 0.65 * T.a,
                chin - 0.05 * HH
            ],
            [
                tcx + 0.75 * T.a,
                torsoBot - 0.1 * HH
            ]
        ], o.belt, 5.5 * u, 1.8 * u);
        if (o.sash) p.band([
            [
                tcx - 1.3 * T.a,
                torsoBot - 0.32 * HH
            ],
            [
                tcx + 1.3 * T.a,
                torsoBot - 0.32 * HH
            ]
        ], o.sash, 0.13 * HH, 1.8 * u);
        if (!o.dress) for(let i = 0; i < 3; i++){
            const y = chin + 0.16 * HH + i * 0.24 * HH;
            p.dot(tcx + 0.8 * T.a, y, 3 * u, INK);
            p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
        }
    });
    p.inkRing(tp, ow, thick);
    if (rifle) {
        p.band([
            B0,
            B1
        ], "#7a4b2a", 5 * u, 1.5 * u, "round");
        p.band([
            lerp2(B0, B1, 0.6),
            B1
        ], "#8d949c", 2.4 * u, 1.2 * u, "round");
    }
    p.stroke(curve(near[0], near[1], near[2]), 5.2 * u, armCol);
    p.dot(near[2][0], near[2][1], 5.5 * u);
    const hx = 300 + 4 * u;
    hatBehind(p, o, H, hx, hc, light, thick, ow, true);
    const hp = blobPts(hx, hc, H);
    p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
    p.inkRing(hp, ow, thick);
    hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
    const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
    faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout");
    p.rot = null;
};
export const swingKid = (p, o, kick, expr, light = DEF_LIGHT, blink = 0)=>{
    const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
    const seat = rope + 18, x0 = 150, x1 = 550;
    p.line([
        [
            350,
            20
        ],
        [
            x0 + 16,
            seat + 4
        ]
    ], "#a07a4c", 10);
    p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
    const g = p.g;
    g.save();
    g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
    g.scale(k, k);
    bodySide(new Pen(g), o, {
        expr,
        mode: "swing",
        pose: kick,
        light,
        seed: 5,
        blink
    });
    g.restore();
    p.line([
        [
            350,
            20
        ],
        [
            x1 - 16,
            seat + 4
        ]
    ], "#a07a4c", 10);
};
export const fxNote = (p, kind, col = "#1f2a44")=>{
    p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
    p.stroke([
        [
            110,
            190
        ],
        [
            110,
            40
        ]
    ], 14);
    if (kind === 0) p.poly([
        [
            110,
            40
        ],
        [
            170,
            70
        ],
        [
            170,
            110
        ],
        [
            110,
            82
        ]
    ], col, 8);
    else {
        p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
        p.stroke([
            [
                186,
                160
            ],
            [
                186,
                20
            ]
        ], 14);
        p.poly([
            [
                110,
                40
            ],
            [
                186,
                20
            ],
            [
                186,
                50
            ],
            [
                110,
                70
            ]
        ], col, 8);
    }
};
export const fxBurst = (p, t, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230)=>{
    const c = 250, e = 1 - (1 - t) ** 3;
    for(let i = 0; i < rays; i++){
        const a = rad(i * 360 / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
        p.poly([
            [
                c + r0 * 0.5 * Math.cos(a + 0.18),
                c + r0 * 0.5 * Math.sin(a + 0.18)
            ],
            [
                c + ra * Math.cos(a),
                c + ra * Math.sin(a)
            ],
            [
                c + r0 * 0.5 * Math.cos(a - 0.18),
                c + r0 * 0.5 * Math.sin(a - 0.18)
            ]
        ], col, Math.max(3, 8 * (1 - t)));
    }
    if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};
export const fxSplash = (p, t)=>{
    const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
    const blue = "#bfe8ff", deep = "#6cc0f0";
    if (rise > 0.02) {
        const pts = [];
        for(let i = 0; i < 19; i++){
            const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
            pts.push([
                c - 330 + 660 * i / 18,
                size - 120 - h
            ]);
        }
        p.poly([
            ...pts,
            [
                c + 330,
                size - 90
            ],
            [
                c - 330,
                size - 90
            ]
        ], blue, 10);
        p.ell(c, size - 100, 360, 46, deep, 10);
    }
    for(let i = 0; i < 8; i++){
        const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
        if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
    }
};
export const fxPuff = (p, t)=>{
    for(let i = 0; i < 5; i++){
        const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
        p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
    }
};
export const fxStars = (p, t)=>{
    for(let i = 0; i < 4; i++){
        const a = t * Math.PI * 2 + i * Math.PI / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts = [];
        for(let k = 0; k < 10; k++){
            const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90);
            pts.push([
                x + r * Math.cos(b),
                y + r * Math.sin(b)
            ]);
        }
        p.poly(pts, "#ffd84a", 6);
    }
};
export const fxCreak = (p, t)=>{
    const j = 6 * Math.sin(t * 40);
    for (const a of [
        -30,
        0,
        30
    ]){
        const b = rad(a - 90);
        p.stroke([
            [
                150 + 70 * Math.cos(b) + j,
                230 + 70 * Math.sin(b)
            ],
            [
                150 + 100 * Math.cos(b) + 10 + j,
                230 + 100 * Math.sin(b)
            ],
            [
                150 + 130 * Math.cos(b) + j,
                230 + 130 * Math.sin(b)
            ]
        ], 10);
    }
};
export const fxRing = (p, t)=>{
    const g = p.g;
    for(let k = 0; k < 3; k++){
        const u = t - k * 0.22;
        if (u <= 0 || u >= 1) continue;
        g.beginPath();
        g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
        g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa";
        g.lineWidth = 9 * (1 - u) + 3;
        g.stroke();
    }
};
export const fxSign = (p)=>{
    const g = p.g, RED = "#d42f2f";
    p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
    p.poly(rrect(14, 14, 686, 506, 40), null, 14);
    p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
    g.beginPath();
    g.moveTo(112, 470);
    g.quadraticCurveTo(350, 300, 588, 470);
    g.strokeStyle = INK;
    g.lineWidth = 16;
    g.lineCap = "round";
    g.stroke();
    for (const x of [
        88,
        612
    ])p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
    for (const x of [
        150,
        278,
        406,
        534
    ]){
        p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);
        p.stroke([
            [
                x - 8,
                210
            ],
            [
                x + 34,
                262
            ],
            [
                x + 46,
                338
            ]
        ], 15, INK);
        p.stroke([
            [
                x + 6,
                210
            ],
            [
                x - 12,
                274
            ],
            [
                x - 36,
                336
            ]
        ], 15, INK);
        p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);
        p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
    }
    for (const [a, b] of [
        [
            [
                96,
                70
            ],
            [
                604,
                452
            ]
        ],
        [
            [
                604,
                70
            ],
            [
                96,
                452
            ]
        ]
    ]){
        p.stroke([
            a,
            b
        ], 58, "#ffffff");
        p.stroke([
            a,
            b
        ], 42, RED);
    }
};
export const fxCloud = (p, seed)=>{
    const blobs = [
        [
            150,
            190,
            80
        ],
        [
            250,
            150,
            105
        ],
        [
            360,
            160,
            95
        ],
        [
            450,
            195,
            70
        ],
        [
            300,
            210,
            90
        ]
    ];
    for (const [x, y, r] of blobs)p.ell(x + seed * 37 % 20 - 10, y, r, r * 0.8, "#ffffff", 0);
    p.ell(300, 235, 230, 40, "#ffffff", 0);
};
export const fxShadow = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 256);
    g.save();
    g.filter = "blur(9px)";
    const lg = g.createLinearGradient(0, 205, 0, 22);
    lg.addColorStop(0, mix(col, WHITE, 0.08));
    lg.addColorStop(0.55, mix(col, WHITE, 0.3));
    lg.addColorStop(1, mix(col, WHITE, 0.85));
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(40, 205);
    g.bezierCurveTo(36, 120, 46, 50, 64, 30);
    g.bezierCurveTo(82, 50, 92, 120, 88, 205);
    g.closePath();
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
};
export const fxContact = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, k] of [
        [
            0,
            0
        ],
        [
            0.32,
            0.02
        ],
        [
            0.5,
            0.22
        ],
        [
            0.66,
            0.58
        ],
        [
            0.82,
            0.88
        ],
        [
            1,
            1
        ]
    ])gr.addColorStop(r, mix(col, WHITE, k));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
};
export const fxPlank = (p)=>{
    p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
    p.line([
        [
            40,
            46
        ],
        [
            150,
            44
        ],
        [
            270,
            50
        ]
    ], "#7d5234", 4);
    p.line([
        [
            60,
            62
        ],
        [
            200,
            64
        ],
        [
            284,
            60
        ]
    ], "#7d5234", 4);
    p.dot(36, 54, 5, INK);
    p.dot(284, 54, 5, INK);
};
export const fxDrum = (p)=>{
    p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
    p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
    p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
    p.line([
        [
            52,
            88
        ],
        [
            82,
            172
        ],
        [
            112,
            88
        ],
        [
            142,
            172
        ],
        [
            172,
            88
        ],
        [
            202,
            172
        ]
    ], INK, 6);
    p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};
export const fxBlob = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, k] of [
        [
            0,
            0
        ],
        [
            0.5,
            0.04
        ],
        [
            0.64,
            0.18
        ],
        [
            0.76,
            0.42
        ],
        [
            0.87,
            0.72
        ],
        [
            0.95,
            0.92
        ],
        [
            1,
            1
        ]
    ])gr.addColorStop(r, mix(col, WHITE, k));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
};
FACE.snore = { eye: ["dash", "dash"], brow: [0, -1], mouth: "o" };
FACE.stubborn = { eye: ["lid", "lid"], brow: [4, -3], mouth: "frown" };
FACE.squint = { eye: ["slit", "slit"], brow: [3, -2], mouth: "dash" };
// zombie faces (v5.7): uneven eyes, teeth / groan
FACE.zombie = { eye: ["shockHalf", "small"], brow: [-3, 4], mouth: "teeth" };
FACE.zgroan = { eye: ["lid", "small"], brow: [2, -2], mouth: "O" };
FACE.zangry = { eye: ["slit", "shockHalf"], brow: [5, -4], mouth: "teeth" };
FACE.zdumb = { eye: ["shock", "small"], brow: [-2, 1], mouth: "wave" };
// talking variants: every face gets "<face>_talk" (same eyes/brows, open mouth) — story.js flips to it while that character speaks (web/talk.js)
for (const k of Object.keys(FACE)) if (!k.endsWith("_talk")) FACE[k + "_talk"] = { ...FACE[k], mouth: "o" };

// ---------------- Roman-era cast (our own designs), built on the Pen / blob / face helpers above ----------------
const STEEL = "#aeb6bf", BRASS = "#d9a845", LEATHER = "#7a4a2a";
export const OUTFITS = {
  legion: { tunic: "#b8322f", cape: "#8f2228", skin: SKIN, helmet: true, armor: true, spear: true, shield: true },
  old: { tunic: "#9c4a3c", cape: "#6e3330", skin: "#f3d6bb", helmet: "old", armor: true, spear: true, shield: false, beard: "#f4f1ea", brows: "#f4f1ea" },
  toga: { tunic: "#f1ead8", skin: "#f5c9a0", toga: "#6b3c8f", hair: "#3b2a20", stout: true },
  civA: { tunic: "#4f7fb8", skin: "#f5c9a0", hair: "#5a3b2a" },
  civB: { tunic: "#d9a441", skin: SKIN, hair: "#2b211c", dress: "#c25a7a" },
  civC: { tunic: "#5d8a3a", skin: "#c99067", hair: "#1e1714", stout: true },
  workA: { tunic: "#8a5d3b", skin: "#f5c9a0", cap: "#c2733a", apron: "#d8c9a6" },
  workB: { tunic: "#3f6a6f", skin: "#ecd0b6", cap: "#5b4a8a", moustache: "#4a3020" },
  // 1932 Australian field kit (our own simplified design)
  solA: { tunic: "#a88a52", skin: "#f5c9a0", slouch: "#8a6e3e" },
  solB: { tunic: "#9c8048", skin: "#ecd0b6", slouch: "#7d643a", moustache: "#5a3b2a" },
  solC: { tunic: "#ad9058", skin: "#e7b98c", slouch: "#8a6e3e" },
  major: { tunic: "#8f7a4c", skin: "#f3d0b0", peak: "#6b5a36", moustache: "#c9c2b4", brows: "#c9c2b4", stout: true },
  farmer: { tunic: "#4f7fb8", skin: "#eab48a", straw: "#e6c46a", apron: "#3b5d8f" },
  masonA: { tunic: "#8a5d3b", skin: "#f5c9a0", cap: "#c2733a", apron: "#d8c9a6" },
  masonB: { tunic: "#3f6a6f", skin: "#ecd0b6", cap: "#5b4a8a", apron: "#d8c9a6", moustache: "#4a3020" },
  masonOld: { tunic: "#8a5d3b", skin: "#f3d6bb", cap: "#c2733a", apron: "#d8c9a6", beard: "#f4f1ea", brows: "#f4f1ea" },
  pisan: { tunic: "#c8302c", cape: "#8f2228", skin: "#f5c9a0", helmet: true, spear: true, shield: true },
  pisanB: { tunic: "#c8302c", cape: "#8f2228", skin: "#ecd0b6", helmet: true, spear: true, shield: true, moustache: "#4a3020" },
  touristA: { tunic: "#e2453c", skin: "#f5c9a0", hair: "#3b2a20" },
  touristB: { tunic: "#f0c43a", skin: "#c99067", hair: "#1e1714", dress: "#3f7fd0" },
  touristC: { tunic: "#3fae7a", skin: "#ecd0b6", cap: "#2f5fb0" },
  uncle: { tunic: "#e8e2d4", skin: "#f5c9a0", hair: "#5a3b2a", stout: true },
  gentA: { tunic: "#2f3550", skin: "#f5c9a0", tophat: true, moustache: "#4a3020", collar: true },
  gentB: { tunic: "#5a3540", skin: "#ecd0b6", tophat: true, beard: "#8a6a4a", collar: true, stout: true },
  gentC: { tunic: "#3c5a48", skin: "#f3d6bb", tophat: true, moustache: "#d8d2c4", brows: "#d8d2c4", collar: true },
  gentD: { tunic: "#4a3a2a", skin: "#e7b98c", hair: "#2b211c", collar: true, stout: true },
  waiter: { tunic: "#1f1d26", skin: "#f5c9a0", hair: "#3b2a20", apron: "#f4f1ea", collar: true },
  sculptor: { tunic: "#7a5a8a", skin: "#f3d6bb", hair: "#6a4a32", apron: "#d8c9a6", moustache: "#6a4a32" },
  mascot: { tunic: "#2f7fd0", skin: "#f7cfa6", cap: "#f2b632", apron: "#ffffff", hair: "#3a2a20" },   // channel mascot (outro)
  digA: { tunic: "#8a6a3b", skin: "#f5c9a0", cap: "#6a5a4a", apron: "#a89878" },
  digB: { tunic: "#4f6a8a", skin: "#ecd0b6", cap: "#3a3a3a", moustache: "#4a3020" },
  // family cast (modern Thai family, for dialogue scenes; kids use s: 0.62-0.72 on the card)
  // ---- modern family cast (v5.7: each one different in hair, face, skin, clothes and accessories) ----
  girlA: { tunic: "#ffd2e0", skin: "#f7d5b5", hair: "#2b1d18", style: "pigtails", bow: "#ff4f8b", dress: "#ff7aa8", dressPat: "dots", patCol: "#ffffff", lashes: true, blush: true, shoes: "#e8443a" },
  momA: { tunic: "#f4efe4", skin: "#efc29a", hair: "#3a221a", style: "bob", cardigan: "#d8506a", pattern: "stripes", patCol: "#2f4f8a", earrings: "#f2c230", necklace: "#fbf6ea", lashes: true, blush: "#ff8a7a", pants: "#3a4a6a", shoes: "#5a3b2a", mole: true },
  dadA: { tunic: "#cfe0f2", skin: "#d9a272", hair: "#1a1412", style: "side", glasses: "square", tie: "#c8342b", stubble: "#3a2a22", pants: "#2f3550", shoes: "#1f1d26", collar: true, stout: true },
  teenA: { tunic: "#2f7a4f", skin: "#b07850", hair: "#18120f", style: "spiky", hoodie: "#f2c230", pattern: "bolt", patCol: "#f2c230", headphones: "#e8443a", pants: "#3a3a48", shoes: "#f4f1ea", freckles: true },
  teenB: { tunic: "#8a6ad8", skin: "#ffe6cf", hair: "#8a4a2a", style: "ponytail", bow: "#f2c230", glasses: "round", pattern: "star", patCol: "#f2c230", overalls: "#4a78c0", pants: "#4a78c0", shoes: "#ff6a5a", lashes: true, blush: true, bag: "#7a4a2a" },
  grandmaA: { tunic: "#7a5a9a", skin: "#f3d6bb", hair: "#d8d4cc", style: "bun", brows: "#d8d4cc", dress: "#5a8a6a", dressPat: "flowers", patCol: "#ffd2e0", glasses: "round", glassCol: "#8a6a3a", necklace: "#fbf6ea", scarf: "#b84a6a", wrinkles: true, blush: "#ff9a8a", shoes: "#5a3b2a" },
  grandpaA: { tunic: "#e8e2d0", skin: "#e0b088", hair: "#f2f0ea", style: "bald", moustache: "#f2f0ea", brows: "#f2f0ea", vest: "#6a5a3a", pattern: "plaid", patCol: "#b89a6a", glasses: "half", wrinkles: true, cane: true, pants: "#5a5a62", shoes: "#3a2a22", stout: true },
  // ---- zombies (v5.7) ----
  zOffice: { zombie: true, tunic: "#c9d6e2", skin: "#9cc488", hair: "#2a2420", style: "side", tie: "#8a2a2a", pants: "#2f3550", shoes: "#1f1d26", collar: true, glasses: "square", flies: true },
  zStudentM: { zombie: true, tunic: "#f2f2ee", skin: "#a9b5a2", hair: "#1a1412", style: "buzz", pants: "#2a3a6a", shoes: "#2a2a2a", badge: "#2a4a9a", collar: true },
  zStudentF: { zombie: true, tunic: "#f2f2ee", skin: "#b4a6c6", hair: "#1a1412", style: "bob", dress: "#2a3a6a", badge: "#c8342b", bow: "#2a3a6a", shoes: "#2a2a2a", lashes: true },
  zNurse: { zombie: true, tunic: "#f4f4f0", skin: "#d6dcc8", hair: "#5a3420", style: "bun", nurseCap: true, dress: "#e8eef0", shoes: "#f4f4f0", lashes: true },
  zWorker: { zombie: true, tunic: "#3a6a9a", skin: "#8ebcae", hardhat: "#f2c230", vest: "#ff7a1a", pants: "#3a4a5a", shoes: "#5a3b2a", stubble: "#2a3a2a", stout: true },
  zGrandpa: { zombie: true, tunic: "#d8d0b8", skin: "#a9b5a2", hair: "#e8e8e0", style: "bald", moustache: "#e8e8e0", brows: "#e8e8e0", cardigan: "#5a4a3a", wrinkles: true, cane: true, pants: "#4a4a52", shoes: "#3a2a22", flies: true },
  zKid: { zombie: true, tunic: "#ffd2e0", skin: "#9cc488", hair: "#3a2a20", style: "pigtails", bow: "#7a3a8a", dress: "#b07ab8", dressPat: "dots", patCol: "#e8d8f0", shoes: "#6a3a7a", bandage: "#ece6d6" },
  zBoss: { zombie: true, tunic: "#3a3a48", skin: "#8ebcae", hair: "#1a1a1a", style: "spiky", pants: "#2a2a34", shoes: "#1f1d26", bandage: "#ece6d6", stout: true, slime: "#b0e04a" },
  zPunk: { zombie: true, tunic: "#1f1d26", skin: "#b4a6c6", hair: "#4ad08a", style: "mohawk", pattern: "heart", patCol: "#4ad08a", vest: "#3a3a48", pants: "#2b2b33", shoes: "#c8342b" },
  // ---- zombie island cast (v5.7) ----
  you: { tunic: "#36b0c8", skin: "#efc29a", hair: "#2a1d16", style: "side", straw: "#e6c46a", pattern: "dots", patCol: "#bfeaf2", pants: "#e8d8a8", shoes: "#f4f1ea", bag: "#c8342b" },
  auntieDang: { tunic: "#e8443a", skin: "#d9a272", hair: "#1a1412", style: "curly", dress: "#c8342b", dressPat: "flowers", patCol: "#ffd2a0", earrings: "#f2c230", necklace: "#f2c230", blush: "#ff8a7a", mole: true, lashes: true, shoes: "#5a3b2a", stout: true },
  coachBig: { tunic: "#2a2a34", skin: "#b07850", hair: "#18120f", style: "buzz", headband: "#e8443a", pattern: "bolt", patCol: "#f2c230", pants: "#e8443a", shoes: "#ffffff", stubble: "#2a1a12", stout: true },
  jay: { tunic: "#c8b88a", skin: "#f7d5b5", hair: "#2b1d18", style: "ponytail", bow: "#4ab070", glasses: "round", scarf: "#4ab070", bag: "#7a4a2a", pants: "#4a5a6a", shoes: "#8a5a3a", freckles: true, lashes: true },
  uncleP: { tunic: "#4f7fb8", skin: "#8f5a36", hair: "#d8d4cc", style: "bald", straw: "#d8b45a", moustache: "#c9c4bb", brows: "#c9c4bb", pattern: "stripes", patCol: "#9ac0e6", wrinkles: true, pants: "#2f3550", shoes: "#3a2a22" },
  zTourist: { zombie: true, tunic: "#f28a3a", skin: "#9cc488", hair: "#3a2a20", style: "side", pattern: "flowers", patCol: "#fff3c4", glasses: "sun", pants: "#f2e2b8", shoes: "#3a6aa8", flies: true, stout: true },
  zTourist2: { zombie: true, tunic: "#ff7aa8", skin: "#b4a6c6", hair: "#e8c060", style: "long", glasses: "sun", dress: "#3ab0c8", dressPat: "stripes", patCol: "#ffffff", shoes: "#ff5a5a" },
  zLifeguard: { zombie: true, tunic: "#d8342b", skin: "#8ebcae", hair: "#c88a3a", style: "spiky", pattern: "heart", patCol: "#ffffff", pants: "#f2c230", shoes: "#2a2a2a" },
  zChef: { zombie: true, tunic: "#f4f4f0", skin: "#a9b5a2", hardhat: "#f4f4f0", apron: "#e8e4da", pants: "#3a3a48", shoes: "#2a2a2a", stubble: "#2a3a2a", stout: true },
  zKidSwim: { zombie: true, tunic: "#f2c230", skin: "#9cc488", hair: "#2a2420", style: "curly", pattern: "star", patCol: "#2c7fd6", pants: "#2c7fd6", shoes: "#2c7fd6" },
  zJacketA: { zombie: true, tunic: "#f28a3a", skin: "#9cc488", hair: "#3a2a20", style: "side", lifejacket: "#ff7a1a", glasses: "sun", slime: false },
  zJacketB: { zombie: true, tunic: "#3ab0c8", skin: "#b4a6c6", hair: "#e8c060", style: "pigtails", bow: "#ff3a8a", lifejacket: "#ff7a1a", slime: false },
  zJacketC: { zombie: true, tunic: "#d8342b", skin: "#8ebcae", hair: "#18120f", style: "spiky", lifejacket: "#ff7a1a", slime: false },
  zJacketD: { zombie: true, tunic: "#4ab070", skin: "#a9b5a2", hair: "#d8d4cc", style: "bald", moustache: "#d8d4cc", lifejacket: "#ff7a1a", slime: false },
  // extra modern people
  kidBoy: { tunic: "#3a8ad8", skin: "#f7d5b5", hair: "#5a3420", style: "curly", pattern: "stripes", patCol: "#ffffff", overalls: "#d84a3a", freckles: true, blush: true, shoes: "#f2c230" },
  officeW: { tunic: "#2f3550", skin: "#7f5236", hair: "#1a1412", style: "afro", earrings: "#f2c230", necklace: "#f2c230", collar: true, pants: "#2f3550", shoes: "#c8342b", lashes: true },
  punk: { tunic: "#1f1d26", skin: "#ffe6cf", hair: "#ff3a8a", style: "mohawk", glasses: "sun", pattern: "heart", patCol: "#ff3a8a", vest: "#3a3a48", pants: "#2b2b33", shoes: "#c8342b" },
  coach: { tunic: "#e8443a", skin: "#b07850", hair: "#18120f", style: "buzz", headband: "#ffffff", pattern: "stripes", patCol: "#ffffff", pants: "#2f3550", shoes: "#ffffff", stubble: "#2a1a12", stout: true },
  auntie: { tunic: "#f2c230", skin: "#d9a272", hair: "#2b1d18", style: "long", clip: "#e8443a", earrings: "#e8443a", dress: "#e86a2a", dressPat: "flowers", patCol: "#fff3c4", bag: "#8a3a2a", lashes: true, blush: true, mole: true },
};
const slouchHat = (p, cx, hc, H, u, O) => {
  const top = hc - H.b * 0.62, col = O.slouch, dk = mix(col, INK, 0.45);
  // brim: wide flat ellipse, left side pinned up
  p.ell(cx + 6 * u, top + 6 * u, H.a * 1.55, H.b * 0.2, col, 2.2 * u);
  p.poly([[cx - H.a * 1.0, top + 4 * u], [cx - H.a * 1.15, top - H.b * 0.62], [cx - H.a * 0.75, top - H.b * 0.5], [cx - H.a * 0.55, top + 2 * u]], dk, 2 * u);
  // crown
  const cr = [[cx - H.a * 0.7, top + 2 * u], [cx - H.a * 0.62, top - H.b * 0.58], [cx, top - H.b * 0.72], [cx + H.a * 0.62, top - H.b * 0.58], [cx + H.a * 0.7, top + 2 * u]];
  p.poly(cr, col, 2.2 * u);
  p.band([[cx - H.a * 0.68, top - 5 * u], [cx + H.a * 0.68, top - 5 * u]], "#3e3226", 7 * u, 1.2 * u);
  p.ell(cx - H.a * 0.98, top - H.b * 0.32, 7 * u, 7 * u, "#d9b04a", 1.2 * u); // rising-sun badge stand-in
};
const peakCap = (p, cx, hc, H, u, O) => {
  const top = hc - H.b * 0.78;
  p.poly([[cx - H.a * 0.98, top + 6 * u], [cx - H.a * 1.05, top - H.b * 0.42], [cx + H.a * 1.05, top - H.b * 0.42], [cx + H.a * 0.98, top + 6 * u]], O.peak, 2.2 * u);
  p.band([[cx - H.a * 0.98, top], [cx + H.a * 0.98, top]], "#b8282b", 8 * u, 1.2 * u);
  p.poly([[cx - H.a * 0.75, top + 6 * u], [cx + H.a * 0.75, top + 6 * u], [cx + H.a * 0.62, top + 14 * u], [cx - H.a * 0.62, top + 14 * u]], "#2b241c", 1.6 * u);
  p.ell(cx, top - H.b * 0.2, 8 * u, 6 * u, "#e2c060", 1.2 * u);
};
const strawHat = (p, cx, hc, H, u, O) => {
  const top = hc - H.b * 0.6;
  p.ell(cx, top + 4 * u, H.a * 1.6, H.b * 0.22, O.straw, 2.2 * u);
  p.poly([[cx - H.a * 0.72, top + 2 * u], [cx - H.a * 0.6, top - H.b * 0.55], [cx + H.a * 0.6, top - H.b * 0.55], [cx + H.a * 0.72, top + 2 * u]], O.straw, 2.2 * u);
  p.band([[cx - H.a * 0.7, top - 4 * u], [cx + H.a * 0.7, top - 4 * u]], "#b8442f", 6 * u, 1 * u);
  for (let i = -4; i <= 4; i++) p.stroke([[cx + i * 0.32 * H.a, top + 2 * u], [cx + i * 0.38 * H.a, top + 10 * u]], 1 * u, "#c9a24a");
};
/** Lewis-style light machine gun, held across the body, muzzle toward +x (flip the card to aim left) */
const lmg = (p, x, y, u, aimUp = 0) => {
  p.rot = aimUp ? [aimUp, x, y] : p.rot;
  p.band([[x - 60 * u, y + 8 * u], [x - 20 * u, y]], "#6b4a2a", 12 * u, 1.6 * u);           // stock
  p.band([[x - 22 * u, y], [x + 95 * u, y - 6 * u]], "#3c4044", 16 * u, 1.8 * u);           // cooling shroud
  for (let k = 0; k < 7; k++) p.stroke([[x + (k * 13) * u, y - 13 * u], [x + (k * 13 - 1) * u, y + 7 * u]], 1.4 * u, "#262a2e");
  p.band([[x + 92 * u, y - 6 * u], [x + 118 * u, y - 7 * u]], "#2a2d30", 6 * u, 1.2 * u);   // muzzle
  p.ell(x + 8 * u, y - 16 * u, 24 * u, 8 * u, "#4a4e52", 1.8 * u);                          // pan magazine
  p.ell(x + 8 * u, y - 18 * u, 6 * u, 3 * u, "#2a2d30", 0);
  p.poly([[x - 6 * u, y + 6 * u], [x + 4 * u, y + 6 * u], [x, y + 24 * u], [x - 9 * u, y + 22 * u]], "#3c4044", 1.4 * u); // grip
};

/** galea: iron bowl, brass brow band, cheek guards, transverse red crest */
const galea = (p, H, cx, hc, light, thick, ow, old, u) => {
  const crest = old ? "#8d4b3f" : "#d2372f", bowl = old ? "#8f8a7e" : STEEL;
  // crest (behind the bowl top)
  const cy0 = hc - H.b * 0.98;
  const cr = ellPts(cx, cy0, 0.66 * 2 * H.a, 0.42 * 2 * H.b, 180, 360, 0, 40);
  cr.push([cx + 0.66 * 2 * H.a * 0.98, cy0 + 4 * u], [cx - 0.66 * 2 * H.a * 0.98, cy0 + 4 * u]);
  const crP = [...ellPts(cx, cy0 + 2 * u, 0.62 * 2 * H.a, 0.36 * 2 * H.b, 180, 360, 0, 40)];
  p.shadedFill(crP, crest, mul(crest, [0.7, 0.62, 0.7]), light, 0.62 * 2 * H.a, 0.3);
  p.clip(crP, () => { for (let i = -9; i <= 9; i++) p.stroke([[cx + i * 7.4 * u, cy0], [cx + i * 9.4 * u, cy0 - 0.62 * H.b * Math.cos(i / 11)]], 1.4 * u, mul(crest, [0.62, 0.55, 0.62])); });
  if (old) p.clip(crP, () => { for (let i = 0; i < 6; i++) p.ell(cx + (i - 3) * 22 * u, cy0 - 18 * u - (i % 2) * 10 * u, 9 * u, 5 * u, "#6f6a5e", 0); });
  p.inkRing(crP, ow * 0.85, thick);
  p.poly(rrect(cx - 10 * u, cy0 - 6 * u, cx + 10 * u, cy0 + 6 * u, 3 * u), BRASS, 2 * u);
  // bowl: upper head cap
  const bandY = hc - H.b * 0.42;
  const bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
  p.shadedFill(bp, bowl, mul(bowl, [0.62, 0.64, 0.72]), light, H.a, 0.4);
  p.clip(bp, () => {
    p.stroke(ellPts(cx - 20 * u, bandY - 0.3 * H.b, 0.25 * H.a, 0.18 * H.b, 200, 300, 0, 16), 4 * u, "#ffffff55");
    if (old) for (let i = 0; i < 9; i++) p.ell(cx + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (3 + (i % 3) * 2) * u, (2 + (i % 2)) * u, "#8a4b22", 0);
  });
  p.inkRing(bp, ow * 0.9, thick);
  p.band([[cx - H.a * 1.04, bandY], [cx + H.a * 1.04, bandY]], old ? "#a88a4a" : BRASS, 7 * u, 1.8 * u, "round");
  for (const s of [-1, 1]) p.dot(cx + s * 0.55 * H.a, bandY, 2.2 * u, "#fff3c4");
};
const cheeks = (p, H, cx, hc, light, ow, old, u) => {
  const bowl = old ? "#8f8a7e" : STEEL;
  for (const s of [-1, 1]) {
    const x0 = cx + s * 0.78 * H.a, x1 = cx + s * 1.07 * H.a, y0 = hc - H.b * 0.42, y1 = hc + H.b * 0.48;
    const pts = [[x0, y0], [x1, y0], [x1 - s * 0.04 * H.a, y1 - 0.1 * H.b], [x0 + s * 0.06 * H.a, y1], [x0 - s * 0.05 * H.a, (y0 + y1) / 2]];
    p.shadedFill(pts, bowl, mul(bowl, [0.62, 0.64, 0.72]), light, 0.2 * H.a, 0.3);
    p.poly(pts, null, ow * 0.8);
    p.dot((x0 + x1) / 2, (y0 + y1) / 2 - 0.05 * H.b, 2.2 * u, BRASS);
  }
};
const cobweb = (p, cx, cy, r, u) => {
  const g = p.g; g.save(); g.globalAlpha = 0.8;
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + 0.9 * i / 6); p.stroke([[cx, cy], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]], 1.1 * u, "#f2f2f2"); }
  for (let k = 1; k <= 4; k++) { const rr = r * k / 4.3, pts = []; for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + 0.9 * i / 6); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } p.stroke(pts, 1 * u, "#f2f2f2"); }
  g.restore();
};


// ---------------- LOOK: hair styles, face details, clothes, accessories (v5.7) ----------------
// Outfit fields (all optional):  style: 'short'|'side'|'long'|'bob'|'ponytail'|'pigtails'|'bun'|'spiky'|'curly'|'afro'|'bald'|'buzz'|'mohawk'
//   face: lashes, blush, freckles, wrinkles, mole, stubble (colour), glasses: 'round'|'square'|'sun'|'half' (+ glassCol), earrings (colour)
//   head: bow (colour), headband (colour), clip (colour), headphones (colour, round the neck)
//   body: pattern: 'stripes'|'dots'|'plaid'|'flowers'|'star'|'heart'|'bolt' (+ patCol), vest / cardigan (colour, open jacket over the top),
//         hoodie (colour of hood + strings), overalls (colour), tie (colour), necklace (colour, pearls), scarf (colour), pants, shoes, bag (strap colour), cane: true
// Skin tones: SKIN_TONES.light / fair / warm / tan / brown / deep
export const SKIN_TONES = { light: "#ffe6cf", fair: "#f7d5b5", warm: "#efc29a", tan: "#d9a272", brown: "#b07850", deep: "#7f5236" };
const hairBack = (p, O, cx, hc, H, u, light) => {
  const c = O.hair, dk = mul(c, SH_FELT), st = O.style, ow = 4.5 * u;
  const blob = (x, y, a, b, extra = {}) => { const pts = blobPts(x, y, { a, b, nTop: 2, nBot: 2, egg: 0, asym: 0, rot: 0, noise: 0.03, seed: 5, ...extra }); p.shadedFill(pts, c, dk, light, a, 0.35); p.poly(pts, null, ow); return pts; };
  if (st === 'long') { const pts = blobPts(cx, hc + H.b * 0.55, { a: H.a * 1.14, b: H.b * 1.6, nTop: 2.2, nBot: 2.6, egg: 0.1, asym: 0, rot: 0, noise: 0.015, seed: 6 }); p.shadedFill(pts, c, dk, light, H.a, 0.35); p.poly(pts, null, ow); }
  if (st === 'bob') { const pts = [[cx - H.a * 1.12, hc - H.b * 0.5], [cx + H.a * 1.12, hc - H.b * 0.5], [cx + H.a * 1.16, hc + H.b * 0.78], [cx - H.a * 1.16, hc + H.b * 0.78]]; p.shadedFill(pts, c, dk, light, H.a, 0.35); p.poly(pts, null, ow); }
  if (st === 'ponytail') { const x = cx + H.a * 1.0; blob(x + 14 * u, hc + H.b * 0.2, 0.32 * H.a, 0.75 * H.b, { rot: rad(-18), egg: -0.3 }); }
  if (st === 'pigtails') for (const s of [-1, 1]) blob(cx + s * H.a * 1.18, hc + H.b * 0.15, 0.3 * H.a, 0.55 * H.b, { rot: rad(s * 14), egg: -0.3 });
  if (st === 'afro') blob(cx, hc - H.b * 0.15, H.a * 1.42, H.b * 1.25, { noise: 0.06 });
  if (st === 'bun') blob(cx, hc - H.b * 1.12, 0.42 * H.a, 0.36 * H.b);
};
const hairFront = (p, O, cx, hc, H, u, light, hp, seed, facing) => {
  const c = O.hair, dk = mul(c, SH_FELT), st = O.style, ow = 4.5 * u, top = hc - H.b;
  if (st === 'bald') { for (const s of [-1, 1]) { const pts = blobPts(cx + s * 0.92 * H.a, hc - 0.12 * H.b, { a: 0.2 * H.a, b: 0.34 * H.b, nTop: 2, nBot: 2, egg: 0, asym: 0, rot: 0, noise: 0.05, seed: 8 + s }); p.shadedFill(pts, c, dk, light, H.a, 0.3); p.poly(pts, null, 3 * u); }
    p.stroke(ellPts(cx - 16 * u, top + 14 * u, 14 * u, 6 * u, 200, 320, 0, 12), 4 * u, "#ffffff77"); return; }
  if (st === 'buzz') { const arc = hp.filter(([x, y]) => y < hc - 0.45 * H.b); p.poly(arc, mix(c, O.skin || SKIN, 0.35), 0); for (let i = 0; i < 26; i++) p.dot(cx + (i % 9 - 4) * (0.15 - Math.floor(i / 9) * 0.0) * H.a * (1 - 0.15 * (2 - Math.floor(i / 9))), top + 12 * u + Math.floor(i / 9) * 7 * u, 1.1 * u, dk); return; }
  if (!(st === 'bob' || st === 'long' || st === 'pigtails')) hatOn(p, { hat: "hair", hair: c, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  if (st === 'bob' || st === 'long' || st === 'pigtails') { // rounded crown + fringe with a soft zig-zag edge
    const y = hc - 0.38 * H.b, arc = hp.filter(([x, yy]) => yy < y).map(([x, yy]) => [cx + (x - cx) * 1.04, hc + (yy - hc) * 1.04]);
    const i0 = arc.reduce((m, q, i) => (q[0] < arc[m][0] ? i : m), 0); const ord = [...arc.slice(i0), ...arc.slice(0, i0)];
    const pts = ord.filter(([x]) => true); const xl = Math.min(...pts.map((q) => q[0])), xr = Math.max(...pts.map((q) => q[0]));
    const edge = []; for (let i = 0; i <= 8; i++) edge.push([xr - (xr - xl) * i / 8, y + (i % 2 ? 7 * u : 0) + (i === 0 || i === 8 ? 10 * u : 0)]);
    const top = pts.sort((a, b) => a[0] - b[0]).filter((q) => q[1] < hc); const poly = [...top.filter((q, i) => i % 2 === 0 || q[1] < hc - 0.8 * H.b)];
    const cap = []; for (let i = 0; i <= 24; i++) { const a = Math.PI + Math.PI * i / 24; cap.push([cx + Math.cos(a) * H.a * 1.04, hc - 0.38 * H.b + Math.sin(a) * H.b * 0.66 * 1.04]); }
    const f = [...cap, ...edge]; p.shadedFill(f, c, dk, light, H.a, 0.35); p.poly(f, null, ow);
    p.stroke([[cx + 8 * u, hc - 0.95 * H.b], [cx - 4 * u, y + 2 * u]], 1.2 * u); }
  if (st === 'spiky' || st === 'mohawk') { const n = st === 'mohawk' ? 3 : 7; for (let i = 0; i < n; i++) { const k = n === 1 ? 0 : i / (n - 1) - 0.5, x = cx + k * (st === 'mohawk' ? 0.5 : 1.6) * H.a, y = top + Math.abs(k) * 40 * u + 6 * u, h = (st === 'mohawk' ? 46 : 30) * u * (1 - Math.abs(k) * 0.8);
    const tri = [[x - 15 * u, y + 4 * u], [x + 4 * u + k * 30 * u, y - h], [x + 15 * u, y + 4 * u]]; p.shadedFill(tri, c, dk, light, 20 * u, 0.3); p.poly(tri, null, 3.5 * u); } }
  if (st === 'curly' || st === 'afro') for (let i = 0; i < 9; i++) { const a = rad(200 + i * 17.5), r = st === 'afro' ? 1.05 : 0.92; p.ell(cx + Math.cos(a) * H.a * r, hc - 0.05 * H.b + Math.sin(a) * H.b * r, 15 * u, 13 * u, c, 3 * u); }
  if (st === 'ponytail' || st === 'pigtails') { const xs = st === 'ponytail' ? [1] : [-1, 1]; for (const s of xs) p.ell(cx + s * H.a * 1.02, hc + 0.05 * H.b, 6 * u, 8 * u, O.bow || "#e8443a", 2 * u); }
  if (st === 'side') p.poly([[cx - H.a * 0.2, top + 4 * u], [cx + H.a * 0.95, hc - 0.55 * H.b], [cx + H.a * 0.98, hc - 0.32 * H.b], [cx + H.a * 0.25, hc - 0.6 * H.b]], c, 3 * u);
};
const faceExtras = (p, O, cx, hc, H, u, facing) => {
  const fx = cx + 7 * u * facing, top = hc - H.b;
  if (O.wrinkles) { for (const s of [-1, 1]) { const x = fx + s * 13 * u; p.stroke([[x + s * 11 * u, hc - 5 * u], [x + s * 16 * u, hc - 2 * u]], 1.4 * u, "#00000055"); p.stroke([[x + s * 11 * u, hc + 2 * u], [x + s * 16 * u, hc + 4 * u]], 1.4 * u, "#00000055"); }
    for (const k of [0, 1]) p.stroke(ellPts(fx, hc - 34 * u - k * 6 * u, 14 * u, 3 * u, 200, 340, 0, 10), 1.3 * u, "#00000044");
    for (const s of [-1, 1]) p.stroke(ellPts(fx + s * 13 * u, hc + 18 * u, 8 * u, 7 * u, s > 0 ? 300 : 180, s > 0 ? 360 : 240, 0, 8), 1.3 * u, "#00000040"); }
  if (O.blush) for (const s of [-1, 1]) { const g = p.g; g.save(); g.globalAlpha = 0.45; p.ell(fx + s * 24 * u, hc + 10 * u, 8 * u, 4.5 * u, O.blush === true ? "#ff7a8a" : O.blush, 0); g.restore(); }
  if (O.freckles) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.dot(fx + s * (18 + (i % 2) * 6) * u + s * i * 2 * u, hc + 7 * u + (i % 3) * 3 * u, 1.1 * u, "#a0603a");
  if (O.mole) p.dot(fx + 14 * u, hc + 24 * u, 1.6 * u, "#3a2020");
  if (O.stubble) { const g = p.g; g.save(); g.globalAlpha = 0.35; p.ell(fx, hc + 24 * u, 22 * u, 14 * u, O.stubble, 0, 0, 180); g.restore(); }
  if (O.lashes) for (const s of [-1, 1]) { const x = fx + s * 13 * u; for (let k = 0; k < 3; k++) p.stroke([[x + s * (2 + k * 3) * u, hc - 5 * u], [x + s * (4 + k * 4.5) * u, hc - 10 * u + k * 1.5 * u]], 1.8 * u); }
  if (O.glasses) { const gc = O.glassCol || (O.glasses === 'sun' ? "#1f1d26" : "#2b2b33"), sq = O.glasses === 'square', y = O.glasses === 'half' ? hc + 4 * u : hc;
    for (const s of [-1, 1]) { const x = fx + s * 13 * u;
      if (O.glasses === 'sun') p.poly(rrect(x - 11 * u, y - 7 * u, x + 11 * u, y + 7 * u, 5 * u), "#1f1d26", 2 * u);
      else if (sq) p.poly(rrect(x - 10 * u, y - 7.5 * u, x + 10 * u, y + 7.5 * u, 2.5 * u), "#ffffff22", 2.2 * u);
      else if (O.glasses === 'half') p.poly([[x - 10 * u, y - 1 * u], [x + 10 * u, y - 1 * u], [x + 9 * u, y + 6 * u], [x - 9 * u, y + 6 * u]], "#ffffff22", 2 * u);
      else p.ell(x, y, 10 * u, 10 * u, "#ffffff22", 2.4 * u);
      p.stroke([[x + s * 10 * u, y - 2 * u], [x + s * 20 * u, y - 5 * u]], 2 * u, gc); }
    p.stroke([[fx - 3 * u, y - 2 * u], [fx + 3 * u, y - 2 * u]], 2 * u, gc);
    if (O.glasses === 'sun') for (const s of [-1, 1]) p.stroke([[fx + s * 13 * u - 6 * u, y - 3 * u], [fx + s * 13 * u - 1 * u, y - 5 * u]], 1.6 * u, "#ffffff88"); }
  if (O.earrings) for (const s of [-1, 1]) { p.dot(cx + s * H.a * 0.98, hc + 0.22 * H.b, 3.2 * u, O.earrings); p.ell(cx + s * H.a * 0.98, hc + 0.22 * H.b + 9 * u, 4 * u, 5 * u, O.earrings, 1.4 * u); }
  if (O.headband) p.band([[cx - H.a * 0.96, hc - 0.5 * H.b], [cx, top + 4 * u], [cx + H.a * 0.96, hc - 0.5 * H.b]], O.headband, 7 * u, 1.6 * u, "round");
  if (O.clip) p.poly([[cx - H.a * 0.62, hc - 0.6 * H.b], [cx - H.a * 0.3, hc - 0.72 * H.b], [cx - H.a * 0.3, hc - 0.6 * H.b], [cx - H.a * 0.62, hc - 0.48 * H.b]], O.clip, 1.6 * u);
  if (O.bow && O.style !== 'pigtails' && O.style !== 'ponytail') { const x = cx + H.a * 0.55, y = top + 10 * u; for (const s of [-1, 1]) p.poly([[x, y], [x + s * 20 * u, y - 12 * u], [x + s * 20 * u, y + 12 * u]], O.bow, 2 * u); p.ell(x, y, 5 * u, 5 * u, O.bow, 2 * u); }
  if (O.style === 'bun' && O.hair) { p.stroke([[cx - 18 * u, top - 22 * u], [cx + 22 * u, top - 34 * u]], 2.4 * u, "#c8a040"); p.dot(cx + 22 * u, top - 34 * u, 3 * u, "#e04848"); }
};
const clothesTorso = (p, O, tcx, T, chin, torsoBot, HH, u) => {
  const pc = O.patCol || mix(O.tunic, "#ffffff", 0.55), x0 = tcx - 1.3 * T.a, x1 = tcx + 1.3 * T.a, y0 = chin - 0.2 * HH, y1 = torsoBot + 0.1 * HH;
  if (O.pattern === 'stripes') for (let y = y0; y < y1; y += 16 * u) p.band([[x0, y], [x1, y]], pc, 6 * u, 0);
  if (O.pattern === 'dots') for (let y = y0, r = 0; y < y1; y += 15 * u, r++) for (let x = x0 + (r % 2) * 8 * u; x < x1; x += 16 * u) p.dot(x, y, 3.2 * u, pc);
  if (O.pattern === 'plaid') { for (let y = y0; y < y1; y += 20 * u) p.band([[x0, y], [x1, y]], pc + "99", 4 * u, 0); for (let x = x0; x < x1; x += 20 * u) p.band([[x, y0], [x, y1]], pc + "99", 4 * u, 0); }
  if (O.pattern === 'flowers') for (let y = y0 + 8 * u, r = 0; y < y1; y += 24 * u, r++) for (let x = x0 + (r % 2) * 12 * u; x < x1; x += 26 * u) { for (let k = 0; k < 5; k++) { const a = k * 1.2566; p.dot(x + Math.cos(a) * 4 * u, y + Math.sin(a) * 4 * u, 3 * u, pc); } p.dot(x, y, 2.2 * u, "#f2c230"); }
  const cy = (chin + torsoBot) / 2 - 0.02 * HH;
  if (O.pattern === 'star') { const pts = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = (k % 2 ? 7 : 16) * u; pts.push([tcx + Math.cos(a) * r, cy + Math.sin(a) * r]); } p.poly(pts, pc, 1.6 * u); }
  if (O.pattern === 'heart') p.poly([[tcx, cy + 13 * u], [tcx - 15 * u, cy - 2 * u], [tcx - 9 * u, cy - 11 * u], [tcx, cy - 5 * u], [tcx + 9 * u, cy - 11 * u], [tcx + 15 * u, cy - 2 * u]], pc, 1.6 * u);
  if (O.pattern === 'bolt') p.poly([[tcx + 4 * u, cy - 16 * u], [tcx - 10 * u, cy + 2 * u], [tcx - 1 * u, cy + 2 * u], [tcx - 5 * u, cy + 16 * u], [tcx + 10 * u, cy - 3 * u], [tcx + 1 * u, cy - 3 * u]], pc, 1.6 * u);
  if (O.overalls) { p.poly([[tcx - 0.62 * T.a, cy - 6 * u], [tcx + 0.62 * T.a, cy - 6 * u], [tcx + 1.2 * T.a, y1], [tcx - 1.2 * T.a, y1]], O.overalls, 1.8 * u); for (const s of [-1, 1]) { p.band([[tcx + s * 0.5 * T.a, cy - 4 * u], [tcx + s * 0.62 * T.a, chin - 0.05 * HH]], O.overalls, 7 * u, 1.4 * u); p.dot(tcx + s * 0.5 * T.a, cy - 2 * u, 2.6 * u, "#e2c060"); } p.poly(rrect(tcx - 10 * u, cy + 4 * u, tcx + 10 * u, cy + 18 * u, 2 * u), mul(O.overalls, [0.85, 0.85, 0.9]), 1.4 * u); }
  if (O.tie) p.poly([[tcx - 4 * u, chin + 0.12 * HH], [tcx + 4 * u, chin + 0.12 * HH], [tcx + 7 * u, cy + 18 * u], [tcx, cy + 26 * u], [tcx - 7 * u, cy + 18 * u]], O.tie, 1.6 * u);
  if (O.hoodie) { p.poly(rrect(tcx - 0.55 * T.a, cy + 8 * u, tcx + 0.55 * T.a, cy + 28 * u, 6 * u), mul(O.tunic, [0.9, 0.9, 0.95]), 1.6 * u); for (const s of [-1, 1]) { p.stroke([[tcx + s * 6 * u, chin + 0.1 * HH], [tcx + s * 8 * u, cy - 4 * u]], 2 * u, O.hoodie); p.dot(tcx + s * 8 * u, cy - 3 * u, 2.4 * u, "#e8e4dc"); } }
  const open = O.vest || O.cardigan; if (open) for (const s of [-1, 1]) { p.poly([[tcx + s * 0.18 * T.a, chin + 0.02 * HH], [tcx + s * 1.5 * T.a, chin - 0.05 * HH], [tcx + s * 1.5 * T.a, y1], [tcx + s * 0.28 * T.a, y1]], open, 1.8 * u); if (O.cardigan) for (let k = 0; k < 3; k++) p.dot(tcx + s * 0.34 * T.a, cy - 14 * u + k * 16 * u, 2.4 * u, "#f2ead8"); }
};
const clothesOver = (p, O, tcx, T, chin, torsoBot, HH, u, cx, hc, H) => {
  if (O.hoodie) { const pts = [[tcx - 0.75 * T.a, chin + 0.02 * HH], [tcx - 0.5 * T.a, chin - 0.1 * HH], [tcx + 0.5 * T.a, chin - 0.1 * HH], [tcx + 0.75 * T.a, chin + 0.02 * HH], [tcx + 0.4 * T.a, chin + 0.1 * HH], [tcx - 0.4 * T.a, chin + 0.1 * HH]]; p.poly(pts, O.hoodie, 2 * u); }
  if (O.scarf) { p.band([[tcx - 0.62 * T.a, chin + 0.04 * HH], [tcx + 0.62 * T.a, chin + 0.04 * HH]], O.scarf, 0.12 * HH, 2 * u, "round"); p.poly([[tcx + 0.25 * T.a, chin + 0.06 * HH], [tcx + 0.5 * T.a, chin + 0.06 * HH], [tcx + 0.58 * T.a, chin + 0.5 * HH], [tcx + 0.32 * T.a, chin + 0.52 * HH]], O.scarf, 2 * u); for (let k = 0; k < 4; k++) p.stroke([[tcx + (0.34 + k * 0.07) * T.a, chin + 0.52 * HH], [tcx + (0.34 + k * 0.07) * T.a, chin + 0.58 * HH]], 1.6 * u, O.scarf); }
  if (O.necklace) for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.15 + 0.7 * k / 10); p.dot(tcx + Math.cos(a) * 0.42 * T.a, chin + Math.sin(a) * 0.2 * HH, 3 * u, O.necklace); }
  if (O.headphones) { p.stroke(ellPts(tcx, chin + 0.02 * HH, 0.55 * T.a, 0.1 * HH, 0, 180, 0, 16), 4 * u, "#2b2b33"); for (const s of [-1, 1]) p.poly(rrect(tcx + s * 0.55 * T.a - 8 * u, chin - 0.02 * HH, tcx + s * 0.55 * T.a + 8 * u, chin + 0.12 * HH, 4 * u), O.headphones, 2 * u); }
  if (O.lifejacket) { const lj = O.lifejacket; for (const sd of [-1, 1]) p.poly([[tcx + sd * 0.12 * T.a, chin - 0.02 * HH], [tcx + sd * 1.15 * T.a, chin + 0.02 * HH], [tcx + sd * 1.2 * T.a, torsoBot - 0.05 * HH], [tcx + sd * 0.16 * T.a, torsoBot - 0.05 * HH]], lj, 2 * u);
    p.ell(tcx, chin - 0.01 * HH, 0.75 * T.a, 0.08 * HH, lj, 2 * u); for (const y of [0.42, 0.68]) { p.band([[tcx - 1.1 * T.a, chin + y * (torsoBot - chin)], [tcx + 1.1 * T.a, chin + y * (torsoBot - chin)]], '#1f1d26', 4 * u, 0); p.poly(rrect(tcx - 6 * u, chin + y * (torsoBot - chin) - 5 * u, tcx + 6 * u, chin + y * (torsoBot - chin) + 5 * u, 1.5 * u), '#c8ccd2', 1.2 * u); }
    for (const sd of [-1, 1]) p.band([[tcx + sd * 0.7 * T.a, chin + 0.2 * (torsoBot - chin)], [tcx + sd * 0.7 * T.a, chin + 0.34 * (torsoBot - chin)]], '#e8e4dc', 5 * u, 0); }
  if (O.bag) { p.band([[tcx - 0.7 * T.a, chin + 0.02 * HH], [tcx + 0.85 * T.a, torsoBot - 0.18 * HH]], O.bag, 6 * u, 1.4 * u); }
};

// ---------------- ZOMBIE look (v5.7) ----------------
// zombie: true → sunken eye rings, stitches, torn clothes with holes, mud / slime stains. Extra fields: bandage (colour, head wrap),
//   hardhat (colour), nurseCap: true, badge (colour, school name tag), slime (colour of drips, default green), flies: true. Arm pose "zombie".
// Zombie skins: SKIN_TONES.zGreen / zGrey / zPurple / zTeal / zPale.  Faces: zombie, zgroan, zangry, zdumb (+ _talk).
Object.assign(SKIN_TONES, { zGreen: "#9cc488", zGrey: "#a9b5a2", zPurple: "#b4a6c6", zTeal: "#8ebcae", zPale: "#d6dcc8" });
const zombieFaceUnder = (p, O, cx, hc, H, u, facing) => {
  const fx = cx + 7 * u * facing, g = p.g; g.save(); g.globalAlpha = 0.55;
  for (const s of [-1, 1]) p.ell(fx + s * 13 * u, hc + 1 * u, 12 * u, 11 * u, "#4a3a5a", 0);
  g.restore();
};
const zombieFace = (p, O, cx, hc, H, u, facing, seed) => {
  const fx = cx + 7 * u * facing, sd = (k) => rnd(seed + 31, k);
  // stitched scar across forehead or cheek
  const side = sd(1) < 0.5 ? -1 : 1, y0 = sd(2) < 0.5 ? hc - 32 * u : hc + 10 * u, x0 = fx + side * (sd(2) < 0.5 ? 2 : 22) * u;
  p.stroke([[x0 - 16 * u, y0 - 4 * u], [x0 + 16 * u, y0 + 5 * u]], 2.2 * u, "#5a3a4a");
  for (let k = -2; k <= 2; k++) { const x = x0 + k * 7 * u, y = y0 + k * 2.2 * u; p.stroke([[x - 2 * u, y - 5 * u], [x + 2 * u, y + 5 * u]], 1.6 * u, "#2a1a24"); }
  // rotten patches
  const g = p.g; g.save(); g.globalAlpha = 0.5;
  p.ell(cx - side * 0.55 * H.a, hc - 0.5 * H.b, 10 * u, 7 * u, mul(O.skin, [0.7, 0.75, 0.7]), 0); p.ell(cx + side * 0.6 * H.a, hc + 0.45 * H.b, 7 * u, 5 * u, mul(O.skin, [0.7, 0.75, 0.7]), 0);
  g.restore();
  if (O.bandage) { const b = O.bandage, y = hc - 0.62 * H.b; p.band([[cx - H.a * 1.02, y + 10 * u], [cx, y - 4 * u], [cx + H.a * 1.02, y + 4 * u]], b, 13 * u, 1.6 * u, "round");
    p.band([[cx - H.a * 0.98, y + 22 * u], [cx + H.a * 0.4, y + 6 * u]], b, 9 * u, 1.4 * u, "round"); for (let k = 0; k < 3; k++) p.stroke([[cx - 30 * u + k * 22 * u, y + 2 * u - k * 2 * u], [cx - 26 * u + k * 22 * u, y + 12 * u - k * 2 * u]], 1 * u, "#00000033");
    p.poly([[cx + H.a * 1.0, y + 4 * u], [cx + H.a * 1.3, y + 18 * u], [cx + H.a * 1.22, y + 26 * u], [cx + H.a * 0.95, y + 14 * u]], b, 1.4 * u); }
  if (O.hardhat) { const top = hc - H.b * 0.55; p.ell(cx, top + 4 * u, H.a * 1.2, H.b * 0.14, O.hardhat, 2 * u); p.ell(cx, top + 2 * u, H.a * 0.92, H.b * 0.62, O.hardhat, 2.2 * u, 180, 360); p.band([[cx, top - H.b * 0.58], [cx, top]], mul(O.hardhat, [0.85, 0.85, 0.8]), 7 * u, 1.2 * u);
    p.poly([[cx + 10 * u, top - 30 * u], [cx + 22 * u, top - 14 * u], [cx + 14 * u, top - 12 * u]], "#3a3a3a", 1 * u); }
  if (O.nurseCap) { const top = hc - H.b * 0.95; p.poly([[cx - 30 * u, top + 14 * u], [cx - 24 * u, top - 10 * u], [cx + 24 * u, top - 10 * u], [cx + 30 * u, top + 14 * u]], "#f6f6f2", 2 * u);
    p.band([[cx - 6 * u, top + 2 * u], [cx + 6 * u, top + 2 * u]], "#d83a3a", 4 * u, 0); p.band([[cx, top - 4 * u], [cx, top + 8 * u]], "#d83a3a", 4 * u, 0); }
};
const zombieBody = (p, O, tcx, T, chin, torsoBot, HH, u, seed) => {
  const sd = (k) => rnd(seed + 57, k), skin = O.skin;
  // holes / rips with skin showing
  for (let i = 0; i < 3; i++) { const x = tcx + (sd(i) - 0.5) * 1.3 * T.a, y = chin + (0.2 + 0.55 * sd(i + 5)) * (torsoBot - chin), r = (7 + 5 * sd(i + 9)) * u, pts = [];
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr = r * (k % 2 ? 0.55 : 1); pts.push([x + Math.cos(a) * rr * 1.2, y + Math.sin(a) * rr]); }
    p.poly(pts, skin, 1.6 * u); }
  // mud / slime stains
  const g = p.g; g.save(); g.globalAlpha = 0.45; for (let i = 0; i < 4; i++) p.ell(tcx + (sd(i + 20) - 0.5) * 1.5 * T.a, chin + sd(i + 24) * (torsoBot - chin), (6 + 6 * sd(i + 28)) * u, (4 + 4 * sd(i + 32)) * u, "#5a4a2a", 0); g.restore();
  if (O.badge) { p.poly(rrect(tcx + 0.25 * T.a, chin + 0.16 * HH, tcx + 0.7 * T.a, chin + 0.26 * HH, 2 * u), "#ffffff", 1.2 * u); for (let k = 0; k < 4; k++) p.dot(tcx + 0.32 * T.a + k * 6 * u, chin + 0.21 * HH, 1.6 * u, O.badge); }
};
const zombieHem = (p, O, x0, x1, y, u, col, seed) => { // jagged torn hem drawn over the bottom edge of clothes
  const pts = [[x0, y - 6 * u]]; const n = 9; for (let i = 0; i <= n; i++) pts.push([x0 + (x1 - x0) * i / n, y + (i % 2 ? 12 : -4) * u + rnd(seed + 71, i) * 6 * u]);
  pts.push([x1, y - 6 * u]); p.poly(pts, col, 1.8 * u);
};
const zombieDrips = (p, O, cx, hc, H, u, t) => { const c = O.slime || "#8fd04a";
  for (const [dx, dy] of [[0.36, 0.5]]) { const x = cx + dx * H.a, y = hc + dy * H.b, l = (8 + 10 * ((t * 0.7) % 1)) * u; p.band([[x, y], [x, y + l]], c, 4 * u, 1.2 * u, "round"); p.ell(x, y + l + 3 * u, 4 * u, 5 * u, c, 1.2 * u); }
};
const zombieFlies = (p, cx, hc, H, u, t) => { for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1, x = cx + Math.cos(a) * H.a * 1.3, y = hc - H.b * 1.1 + Math.sin(a * 1.7) * 18 * u;
  p.dot(x, y, 3 * u); const g = p.g; g.save(); g.globalAlpha = 0.6; p.ell(x - 3 * u, y - 4 * u, 3 * u, 2 * u, "#ffffff", 0.8 * u); p.ell(x + 3 * u, y - 4 * u, 3 * u, 2 * u, "#ffffff", 0.8 * u); g.restore(); } };

// ======================= WEAPON LIBRARY (v5.8) =======================
// Held in the right hand. opts.weapon = name below. Melee / thrown / shield: opts.swing 0..1 (wind-up .. follow-through).
// Guns, bows: opts.aim (degrees, 0 = straight right, negative = up), opts.recoil 0..1, opts.flash (muzzle flash), opts.drawn (bow string pulled 0..1).
// Extinguisher / water gun: opts.spray 0..1. Use combat.js in a story for the timing of each attack type.
export const WEAPONS = {
  // ---- melee ----
  paddle: { type: 'melee', attack: 'overhead', th: 'ไม้พายเรือ', en: 'boat paddle' }, bat: { type: 'melee', attack: 'side', th: 'ไม้เบสบอล', en: 'baseball bat' },
  pan: { type: 'melee', attack: 'side', th: 'กระทะ', en: 'frying pan' }, crowbar: { type: 'melee', attack: 'overhead', th: 'ชะแลง', en: 'crowbar' },
  golfclub: { type: 'melee', attack: 'side', th: 'ไม้กอล์ฟ', en: 'golf club' }, shovel: { type: 'melee', attack: 'overhead', th: 'พลั่ว', en: 'shovel' },
  machete: { type: 'melee', attack: 'side', th: 'มีดพร้า', en: 'machete' }, katana: { type: 'melee', attack: 'side', th: 'ดาบ', en: 'katana' },
  hammer: { type: 'melee', attack: 'overhead', th: 'ค้อน', en: 'hammer' }, sledge: { type: 'melee', attack: 'overhead', th: 'ค้อนปอนด์', en: 'sledgehammer' },
  wrench: { type: 'melee', attack: 'side', th: 'ประแจ', en: 'wrench' }, pipe: { type: 'melee', attack: 'side', th: 'ท่อเหล็ก', en: 'lead pipe' },
  broom: { type: 'melee', attack: 'side', th: 'ไม้กวาด', en: 'broom' }, umbrella: { type: 'melee', attack: 'thrust', th: 'ร่มชายหาด', en: 'umbrella' },
  spear: { type: 'melee', attack: 'thrust', th: 'ฉมวก', en: 'harpoon' }, trident: { type: 'melee', attack: 'thrust', th: 'สามง่าม', en: 'trident' },
  chair: { type: 'melee', attack: 'overhead', th: 'เก้าอี้พับ', en: 'folding chair' }, ukulele: { type: 'melee', attack: 'overhead', th: 'อูคูเลเล่', en: 'ukulele' },
  rod: { type: 'melee', attack: 'side', th: 'คันเบ็ด', en: 'fishing rod' }, torch: { type: 'melee', attack: 'thrust', th: 'คบไฟ', en: 'torch' },
  chainsaw: { type: 'melee', attack: 'thrust', th: 'เลื่อยยนต์', en: 'chainsaw' }, dumbbell: { type: 'melee', attack: 'overhead', th: 'ดัมเบล', en: 'dumbbell' },
  oar: { type: 'melee', attack: 'side', th: 'ไม้แจว', en: 'oar' },
  // ---- guns and bows ----
  pistol: { type: 'gun', attack: 'shoot', th: 'ปืนพก', en: 'pistol' }, shotgun: { type: 'gun', attack: 'shoot', th: 'ปืนลูกซอง', en: 'shotgun' },
  rifle: { type: 'gun', attack: 'shoot', th: 'ปืนไรเฟิล', en: 'rifle' }, flaregun: { type: 'gun', attack: 'shoot', th: 'ปืนยิงพลุ', en: 'flare gun' },
  nailgun: { type: 'gun', attack: 'shoot', th: 'ปืนยิงตะปู', en: 'nail gun' }, watergun: { type: 'spray', attack: 'spray', th: 'ปืนฉีดน้ำ', en: 'water gun' },
  extinguisher: { type: 'spray', attack: 'spray', th: 'ถังดับเพลิง', en: 'fire extinguisher' },
  slingshot: { type: 'bow', attack: 'shoot', th: 'หนังสติ๊ก', en: 'slingshot' }, bow: { type: 'bow', attack: 'shoot', th: 'ธนู', en: 'bow' },
  crossbow: { type: 'gun', attack: 'shoot', th: 'หน้าไม้', en: 'crossbow' },
  // ---- throwables (drawn in hand; in flight use fxProjectile) ----
  coconut: { type: 'throw', attack: 'throw', th: 'ลูกมะพร้าว', en: 'coconut' }, brick: { type: 'throw', attack: 'throw', th: 'อิฐ', en: 'brick' },
  can: { type: 'throw', attack: 'throw', th: 'กระป๋อง', en: 'tin can' }, firecracker: { type: 'throw', attack: 'throw', th: 'ประทัด', en: 'firecracker' },
  bottle: { type: 'throw', attack: 'throw', th: 'ขวดน้ำ', en: 'bottle' },
  // ---- shields ----
  potlid: { type: 'shield', attack: 'block', th: 'ฝาหม้อ', en: 'pot lid' }, surfboard: { type: 'shield', attack: 'block', th: 'กระดานโต้คลื่น', en: 'surfboard' },
  trashlid: { type: 'shield', attack: 'block', th: 'ฝาถังขยะ', en: 'trash-can lid' }, flashlight: { type: 'tool', attack: 'aim', th: 'ไฟฉาย', en: 'flashlight' },
};
export const weaponAngle = (w, o) => { const W = WEAPONS[w] || {};
  if (W.type === 'gun' || W.type === 'bow' || W.type === 'spray' || W.type === 'tool') return rad((o.aim ?? -8) - (o.recoil || 0) * 28);
  if (W.type === 'shield') return rad(-90 + (o.swing ?? 0.3) * 40);
  return rad(-150 + (o.swing ?? 0.3) * 200); };
const WSTEEL = '#c9cfd6', DARKM = '#3a3a42', WOOD = '#a8743e', WOOD2 = '#7a4a2a';
export const drawWeapon = (p, w, hx, hy, ang, u, o = {}) => {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const P = (d, n = 0) => [hx + (ca * d - sa * n) * u, hy + (sa * d + ca * n) * u];   // d along the weapon, n across it
  const shaft = (a, b, col, w2, cap = 'round') => p.band([P(a), P(b)], col, w2 * u, 1.6 * u, cap);
  const quad = (a, b, wa, wb, col, ol = 2) => p.poly([P(a, wa), P(b, wb), P(b, -wb), P(a, -wa)], col, ol * u);
  const head = (d, rx, ry, col, ol = 2) => { const [x, y] = P(d); p.ell(x, y, rx * u, ry * u, col, ol * u, 0, 360, ang * 180 / Math.PI); };
  const flash = (d) => { if (!o.flash) return; for (let k = 0; k < 9; k++) { const a2 = (k - 4) * 0.22, L2 = (k % 2 ? 26 : 44); p.stroke([P(d), [P(d)[0] + Math.cos(ang + a2) * L2 * u, P(d)[1] + Math.sin(ang + a2) * L2 * u]], 5 * u, k % 2 ? '#ffd84a' : '#ffffff'); } };
  switch (w) {
    case 'paddle': shaft(-20, 85, WOOD, 6); quad(80, 125, 9, 16, '#c8894a'); break;
    case 'oar': shaft(-30, 100, WOOD2, 6); quad(95, 150, 8, 12, WOOD); break;
    case 'bat': p.poly([P(-12, 4), P(110, 9), P(118, 0), P(110, -9), P(-12, -4)], '#c8a060', 1.8 * u); shaft(-16, 10, '#2a2a32', 7, 'butt'); break;
    case 'pan': shaft(-10, 45, '#2a2a32', 6); head(70, 26, 22, '#3a3a44', 2.2); head(70, 18, 15, '#5a5a66', 0); break;
    case 'crowbar': p.stroke([P(-15), P(95), P(102, -10), P(98, -18)], 7 * u, '#c8342b'); break;
    case 'golfclub': shaft(-15, 110, WSTEEL, 4); quad(106, 120, 4, 14, '#8a8e96'); shaft(-15, 15, '#1f1d26', 7, 'butt'); break;
    case 'shovel': shaft(-25, 70, WOOD, 6); p.poly([P(68, 14), P(112, 16), P(122, 0), P(112, -16), P(68, -14)], WSTEEL, 2 * u); break;
    case 'machete': shaft(-12, 12, '#2a2a32', 8, 'butt'); p.poly([P(12, 6), P(90, 10), P(100, 0), P(92, -8), P(12, -6)], WSTEEL, 1.8 * u); p.stroke([P(16, 3), P(88, 6)], 2 * u, '#ffffff99'); break;
    case 'katana': shaft(-20, 10, '#1f1d26', 7, 'butt'); p.poly([P(8, -12), P(10, 12), P(14, 12), P(12, -12)], '#c8a040', 1.4 * u); p.poly([P(14, 4), P(125, 7), P(134, 0), P(14, -3)], WSTEEL, 1.6 * u); break;
    case 'hammer': shaft(-15, 60, WOOD, 6); quad(58, 72, 18, 18, DARKM); break;
    case 'sledge': shaft(-30, 95, WOOD, 6); quad(90, 112, 24, 24, DARKM, 2.4); break;
    case 'wrench': shaft(-10, 70, WSTEEL, 9); head(76, 16, 14, WSTEEL, 2); head(82, 7, 6, '#00000000', 0); p.poly([P(80, -4), P(96, -4), P(96, 4), P(80, 4)], '#dfe6ec', 0); break;
    case 'pipe': shaft(-15, 100, '#8a8e96', 9); head(100, 6, 7, '#6a6e76', 1.6); break;
    case 'broom': shaft(-25, 95, '#e2c060', 4); p.poly([P(92, 8), P(128, 20), P(128, -20), P(92, -8)], '#d8a850', 2 * u); for (let k = -2; k <= 2; k++) p.stroke([P(100, k * 3), P(126, k * 7)], 1.4 * u, '#a87a30'); break;
    case 'umbrella': shaft(-10, 120, '#e8423a', 5); head(124, 6, 6, '#f2f2f2', 1.4); p.stroke([P(-10), P(-18, 8), P(-12, 14)], 3 * u, DARKM); break;
    case 'spear': shaft(-30, 160, '#8a5a34', 4.5); p.poly([P(160, 9), P(190, 0), P(160, -9)], WSTEEL, 1.6 * u); p.stroke([P(172, 4), P(166, 11)], 2 * u, WSTEEL); break;
    case 'trident': shaft(-30, 150, '#8a5a34', 4.5); p.stroke([P(150, -18), P(150, 18)], 4 * u, WSTEEL); for (const n of [-18, 0, 18]) p.poly([P(150, n - 4), P(178, n), P(150, n + 4)], WSTEEL, 1.2 * u); break;
    case 'chair': p.stroke([P(0, -24), P(110, -24)], 5 * u, '#8a8e96'); p.stroke([P(0, 24), P(110, 24)], 5 * u, '#8a8e96'); quad(60, 110, 30, 30, '#4a78c0'); quad(20, 40, 28, 28, '#4a78c0'); break;
    case 'ukulele': shaft(-10, 50, WOOD2, 6); head(80, 30, 24, '#d89050', 2); head(70, 7, 7, '#3a2a1a', 0); head(-14, 8, 6, WOOD2, 1.6); break;
    case 'rod': p.stroke([P(-20), P(150, -14)], 3 * u, '#3a3a42'); head(5, 7, 7, '#c8342b', 1.4); p.stroke([P(150, -14), P(160, 40), P(150, 70)], 1 * u, '#ffffffcc'); break;
    case 'torch': shaft(-15, 60, WOOD2, 7); p.ell(P(72)[0], P(72)[1], 12 * u, 18 * u, '#ff9a2a', 1.6 * u, 0, 360, ang * 57.3 + 90); p.ell(P(70)[0], P(70)[1], 6 * u, 10 * u, '#ffe36a', 0, 0, 360, ang * 57.3 + 90); break;
    case 'chainsaw': quad(-10, 30, 16, 16, '#f2a020', 2.2); p.poly([P(30, 8), P(110, 8), P(118, 0), P(110, -8), P(30, -8)], WSTEEL, 2 * u); for (let d = 34; d < 112; d += 8) p.dot(P(d, 9)[0], P(d, 9)[1], 1.6 * u); break;
    case 'dumbbell': shaft(-14, 14, DARKM, 6); quad(14, 26, 16, 16, '#2a2a32'); quad(-26, -14, 16, 16, '#2a2a32'); break;
    case 'pistol': quad(0, 34, 7, 7, DARKM); p.poly([P(4, 6), P(10, 6), P(4, 26), P(-4, 26)], '#2a2a32', 1.6 * u); flash(40); break;
    case 'shotgun': shaft(-50, -20, WOOD2, 12); shaft(-20, 110, DARKM, 8, 'butt'); quad(10, 40, 6, 6, WOOD); flash(116); break;
    case 'rifle': shaft(-55, -15, WOOD2, 12); shaft(-15, 125, DARKM, 6, 'butt'); quad(20, 50, 10, 8, '#3a3a32'); p.poly([P(5, -9), P(40, -9), P(40, -15), P(5, -15)], '#2a2a32', 1.2 * u); flash(130); break;
    case 'flaregun': quad(-6, 40, 9, 11, '#f27a1a', 2); p.poly([P(2, 8), P(12, 8), P(4, 30), P(-6, 30)], '#e8601a', 1.6 * u); flash(46); break;
    case 'nailgun': quad(-10, 46, 10, 12, '#f2c230', 2); quad(46, 54, 5, 5, DARKM); p.poly([P(4, 10), P(14, 10), P(6, 32), P(-4, 32)], '#2a2a32', 1.6 * u); flash(58); break;
    case 'watergun': quad(-12, 40, 12, 14, '#3ab0e0', 2); head(4, 12, 10, '#ff7aa8', 1.6); quad(40, 52, 4, 4, '#f2c230'); if (o.spray) for (let k = 0; k < 6; k++) p.dot(P(60 + k * 14 * (0.5 + o.spray))[0], P(60 + k * 14 * (0.5 + o.spray), Math.sin(k * 2) * 3)[1], 3 * u, '#8fd8ff'); break;
    case 'extinguisher': quad(-30, 30, 16, 16, '#d8342b', 2.2); p.stroke([P(30), P(44, -6), P(58, -6)], 4 * u, '#2a2a32'); if (o.spray) { const g = p.g; g.save(); g.globalAlpha = 0.7; for (let k = 1; k < 7; k++) { const [x, y] = P(58 + k * 24 * o.spray, Math.sin(k * 1.7) * k * 3); p.ell(x, y, (8 + k * 6) * u, (8 + k * 6) * u, '#f4f6f8', 0); } g.restore(); } break;
    case 'slingshot': p.stroke([P(-10), P(20)], 5 * u, WOOD2); p.stroke([P(36, -12), P(20), P(36, 12)], 4 * u, WOOD2); { const pull = (o.drawn ?? 0) * 40; p.stroke([P(36, -12), P(20 - pull), P(36, 12)], 1.6 * u, '#c8342b'); if (o.drawn) p.dot(...P(18 - pull), 4 * u, '#8a8e96'); } break;
    case 'bow': { const pull = (o.drawn ?? 0) * 46; p.arc(P(0)[0], P(0)[1], 18 * u, 70 * u, 0, 0, 1, '#000'); p.stroke([P(-6, -70), P(10, -40), P(14, 0), P(10, 40), P(-6, 70)], 5 * u, WOOD2); p.stroke([P(-6, -70), P(-pull), P(-6, 70)], 1.2 * u, '#f2f0ea'); if (o.drawn) { shaft(-pull, 60, '#c8a060', 2.4); p.poly([P(60, 5), P(72, 0), P(60, -5)], WSTEEL, 1 * u); } } break;
    case 'crossbow': shaft(-40, 50, WOOD2, 8, 'butt'); p.stroke([P(40, -44), P(48, 0), P(40, 44)], 5 * u, DARKM); p.stroke([P(40, -44), P(o.flash ? 40 : 10), P(40, 44)], 1.2 * u, '#f2f0ea'); if (!o.flash) shaft(10, 60, '#c8a060', 2.4); break;
    case 'coconut': head(10, 20, 18, '#5a3a1e', 2); p.dot(...P(4, -6), 2.4 * u, '#2a1a0e'); p.dot(...P(4, 2), 2.4 * u, '#2a1a0e'); break;
    case 'brick': quad(-4, 26, 13, 13, '#b8543a', 2); break;
    case 'can': quad(-2, 24, 10, 10, '#4ab070', 2); p.stroke([P(4, -10), P(4, 10)], 2 * u, '#ffffff99'); break;
    case 'firecracker': for (let k = -1; k <= 1; k++) quad(0, 26, 4, 4, '#d8342b', 1.2); shaft(26, 34, '#e8d8a8', 1.6); p.dot(...P(36), 4 * u, '#ffd84a'); break;
    case 'bottle': quad(-4, 30, 9, 9, '#8fd0f0', 1.8); quad(30, 42, 4, 4, '#8fd0f0', 1.6); head(43, 4, 4, '#2c7fd6', 1.2); break;
    case 'potlid': head(10, 34, 34, '#b8bcc4', 2.4); head(10, 22, 22, '#d8dce2', 0); head(10, 7, 7, DARKM, 1.4); break;
    case 'trashlid': head(10, 44, 44, '#7a8a6a', 2.4); head(10, 30, 30, '#8a9a7a', 0); quad(4, 16, 10, 10, DARKM); break;
    case 'surfboard': p.poly([P(-60, 0), P(0, 26), P(120, 20), P(170, 0), P(120, -20), P(0, -26)], '#3ab0c8', 2.2 * u); p.stroke([P(-50), P(160)], 3 * u, '#f2c230'); break;
    case 'flashlight': shaft(0, 34, '#2a2a32', 9); head(36, 6, 9, '#fff6b0', 1.2); if (o.flash) { const g = p.g; g.save(); g.globalAlpha = 0.35; p.poly([P(36, 8), P(220, 70), P(220, -70), P(36, -8)], '#fff6b0', 0); g.restore(); } break;
  }
};

/** front-facing Roman-era character. opts: expr, blink, look, facing, seed, L/R arm poses, tilt, headTilt, bob, nohelmet, light */
export const romanFront = (p, key, opts = {}) => {
  const O = typeof key === "string" ? OUTFITS[key] : key;
  const { expr = "neutral", blink = 0, look = 0, facing = 0, seed = 3, L = "hang", R = O.spear ? "spear" : "hang", tilt = 0, headTilt = 0,
    bob = 0, nohelmet = false, light = rad(-120), web = false, step = 0 } = opts;
  const lid = lidOf(blink), skin = O.skin ?? SKIN;
  // v5.10 realism: 0 = classic bean-head (≈3.5 heads tall), 1 = realistic proportions (≈6 heads, neck, ears, nose, real hands)
  const RL = +(opts.real ?? O.real ?? globalThis.REALISM ?? 0), hs = 1 - 0.38 * RL, POL = opts.classic || O.armor ? 0 : 1;
  const H = headBlob(seed, 118 * hs, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const HB = HH / hs * (1 + 0.2 * RL), WB = W / hs * (1 + 0.1 * RL), uB = WB / 100, NECK = 0.2 * HH * RL;
  const torsoL = O.stout ? 1.12 : 1.08, legsL = (opts.sit ? 0.62 : 1.38) * (1 + 0.1 * RL), sole = 975;
  const torsoBot = sole - legsL * HB - bob * HB, chin = torsoBot - torsoL * HB, hc = chin - H.b - NECK, hipY = torsoBot - 0.12 * HB;
  const thick = thickAngle(light), ow = 5 * u * (1 + 0.35 * RL), owB = 5 * uB, cx = 300;
  const legCol = O.pants || mix(O.tunic, INK, 0.62), armCol = mix(O.tunic, INK, 0.5);
  const helmet = !!O.helmet && !nohelmet, old = O.helmet === "old";
  p.rot = null;
  if (O.style === 'long' && O.hair && !O.helmet) hairBack(p, O, cx, hc, headBlob(seed, 118, facing), W / 100, light);
  // ---- cape behind everything ----
  if (O.cape) {
    const cp = [[cx - 0.48 * W, chin + 0.08 * HH], [cx + 0.48 * W, chin + 0.08 * HH], [cx + 0.62 * W, sole - 0.55 * HH], [cx + 0.2 * W, sole - 0.45 * HH], [cx - 0.2 * W, sole - 0.5 * HH], [cx - 0.62 * W, sole - 0.55 * HH]];
    p.gradFill(cp, O.cape, mul(O.cape, [0.6, 0.6, 0.7]), light); p.inkRing(cp, ow * 0.8, thick);
  }
  // ---- legs ----
  const dress = !!O.dress;
  for (const side of [-1, 1]) {
    const up = Math.max(0, Math.sin(Math.PI * 2 * (step + (side > 0 ? 0.5 : 0)))) * 30 * (step ? 1 : 0);
    const hx = cx + side * 16 * uB, fx = cx + side * 22 * uB, fy = sole - 4 * uB - up;
    if (opts.sit) { const kx = cx + side * 30 * uB, ky = hipY + (fy - hipY) * 0.35; p.stroke([[hx, hipY], [kx, ky], [fx, fy]], 6.2 * uB, legCol); p.ell(kx, ky, 4.2 * uB, 4.2 * uB, legCol, 2); }
    else if (RL > 0) { const kx = (hx + fx) / 2 + side * 2 * uB, ky = (hipY + fy) / 2, tw = 5.8 * uB * (1 + 1.3 * RL);
      p.stroke(curve([hx, hipY], [(hx + kx) / 2, (hipY + ky) / 2], [kx, ky]), tw, legCol); p.stroke(curve([kx, ky], [(kx + fx) / 2, (ky + fy) / 2], [fx, fy - 3 * uB]), tw * 0.78, legCol);
      p.stroke([[kx - side * tw * 0.3, ky - 6 * uB], [kx + side * tw * 0.15, ky + 6 * uB]], ow * 0.4, mul(legCol, [0.7, 0.7, 0.75])); }
    else p.stroke(curve([hx, hipY], [(hx + fx) / 2 + side * 2 * uB, (hipY + fy) / 2], [fx, fy]), 5.8 * uB * (1 + 0.22 * POL), legCol);
    const sandal = O.shoes || (O.helmet ? LEATHER : "#5a3b2a");
    const shL = 13 * uB * (1 + 0.5 * RL), shW = 7.5 * uB * (1 + 0.6 * RL);
    if (POL && !RL) { const sx = fx + side * 5 * uB, sy = fy + 3 * uB, sh = ellPts(sx, sy, 11 * uB, 8 * uB, 180, 360, 0, 20); p.poly(sh, sandal, ow * 0.75); p.stroke([[sx - 11 * uB, sy], [sx + 11 * uB, sy]], 2.2 * uB, mul(sandal, [0.55, 0.55, 0.55])); }
    else { p.stroke([[fx - side * 3 * uB, fy], [fx + side * shL, fy + 0.5 * uB]], shW + 3, INK);
    p.stroke([[fx - side * 3 * uB, fy], [fx + side * shL, fy + 0.5 * uB]], shW, sandal); }
    if (O.helmet) for (let k = 1; k <= 3; k++) p.stroke([[fx - 4 * uB, fy - k * 0.07 * HB], [fx + 4 * uB, fy - k * 0.07 * HB - 2 * uB]], 2 * uB, LEATHER);
  }
  // ---- upper body ----
  p.rot = tilt ? [rad(tilt), cx, hipY] : null;
  // v5.10.1 polish (default on; opts.classic = old look): shirt-shaped torso that runs down past the belt (no separate skirt box), squarer shoulders, fold lines
  const extD = (O.zombie ? 0.25 : 0.24) * HB * POL;
  const T = { a: (0.4 * WB) / 1.06 * (O.stout ? 1.12 : 1) * (1 + 0.12 * RL), b: 0.5 * (torsoBot + extD - (chin - 0.25 * HB * (1 - 0.8 * RL))), nTop: 2.2 + 0.7 * POL + 1.3 * RL, nBot: 2.6 + 1.2 * POL + 0.6 * RL, egg: (O.stout ? 0.17 : 0.12) * (1 - RL) * (1 - 0.6 * POL) - (O.stout ? 0 : 0.1) * RL, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx + 3 * uB * facing, tcy = torsoBot + extD - T.b, tp = blobPts(tcx, tcy, T);
  const S = (side) => [tcx + side * 0.85 * T.a, chin + 0.12 * HB];
  const arm = (side, pose) => {
    const s = S(side), X = (k) => tcx + side * (T.a * 1.1 + k * uB);
    switch (pose) {
      case "spear": return { pts: [s, [X(6), s[1] + 0.42 * HB], [X(10), s[1] + 0.2 * HB]], front: false };
      case "point": return { pts: [s, [X(28), s[1] - 0.02 * HB], [X(62), s[1] - 0.1 * HB]], front: false, finger: true };
      case "up": return { pts: [s, [X(14), s[1] - 0.3 * HB], [X(22), s[1] - 0.75 * HB]], front: false };
      case "wave": return { pts: [s, [X(16), s[1] - 0.2 * HB], [X(30 + 10 * Math.sin(opts.wv || 0)), s[1] - 0.62 * HB]], front: false };
      case "hip": return { pts: [s, [X(22), s[1] + 0.3 * HB], [tcx + side * T.a * 0.95, torsoBot - 0.3 * HB]], front: false };
      case "belly": return { pts: [s, [X(8), s[1] + 0.45 * HB], [tcx + side * 0.25 * T.a, torsoBot - 0.35 * HB]], front: true };
      case "temple": return { pts: [s, [X(26), s[1] + 0.05 * HB], [cx + side * (H.a + 16 * uB), hc - 0.1 * HB]], front: false, swirl: true };
      case "lift": return { pts: [s, [X(20), s[1] - 0.25 * HB], [X(4), s[1] - 0.82 * HB]], front: false };
      case "shield": return { pts: [s, [X(4), s[1] + 0.4 * HB], [tcx + side * 0.6 * T.a, torsoBot - 0.1 * HB]], front: true };
      case "cross": return { pts: [s, [X(2), s[1] + 0.38 * HB], [tcx - side * 0.45 * T.a, s[1] + 0.32 * HB]], front: true };
      case "reach": { const lf = (opts.lift || 0) * 0.62 * HB; return { pts: [s, [X(42), s[1] - 0.12 * HB - lf * 0.6], [X(82), s[1] - 0.5 * HB - lf]], front: false }; }
      case "cheek": return { pts: [s, [X(16), s[1] + 0.05 * HB], [cx + side * (H.a + 2 * uB), hc + 0.25 * H.b]], front: false };
      case "zombie": return { pts: [s, [X(20), s[1] - 0.04 * HB], [X(40), s[1] - 0.1 * HB]], front: false, droop: true };
      case "thumb": return { pts: [s, [X(20), s[1] + 0.12 * HB], [X(44), s[1] - 0.12 * HB]], front: false, thumb: true };
      default: return { pts: [s, [X(4), s[1] + 0.48 * HB], [X(3), chin + 1.04 * HB]], front: false };
    }
  };
  const arms = [arm(-1, L), arm(1, R)];
  // v5.8 motion: arms swing against the legs while walking / running; zombie arms bob unevenly
  if (step) { const run = opts.run ? 1.8 : 1, ph = Math.PI * 2 * step;
    arms.forEach((a, i) => { const side = i ? 1 : -1, pose = i ? R : L, sw = Math.sin(ph + (side > 0 ? 0 : Math.PI));
      if (pose === 'hang') { a.pts[1] = [a.pts[1][0] + sw * 6 * uB * run, a.pts[1][1] - Math.abs(sw) * 4 * uB * run]; a.pts[2] = [a.pts[2][0] + sw * 14 * uB * run, a.pts[2][1] - (Math.abs(sw) * 10 + (run > 1 ? 18 : 0)) * uB * run]; }
      if (pose === 'zombie') { const b = Math.sin(ph * 0.5 + i * 2.1); a.pts[2] = [a.pts[2][0], a.pts[2][1] + b * 10 * uB]; a.pts[1] = [a.pts[1][0], a.pts[1][1] + b * 5 * uB]; } }); }
  // v5.8 weapons: held in the right hand (R arm), swing 0..1 = wind-up .. follow-through
  const weapon = opts.weapon;
  const drawArm = (a) => {
    if (POL && !RL) { // v5.10.1: sleeve + skin forearm + mitten hand
      const longS = !!(O.hoodie || O.jacket || O.cardigan || O.armor || O.lifejacket || O.overalls && false || O.long), aw = 6.2 * uB;
      const P0 = a.pts[0], P1 = a.pts[1], P2 = a.pts[2], cut = longS ? 1 : 0.45, mid = [P0[0] + (P1[0] - P0[0]) * cut, P0[1] + (P1[1] - P0[1]) * cut];
      if (longS) { p.stroke(curve(P0, P1, P2), aw, armCol); }
      else { p.stroke(curve(mid, P1, P2), aw * 0.86, skin); p.stroke([P0, mid], aw * 1.25, mul(O.tunic, [0.9, 0.9, 0.95])); }
      const dx = P2[0] - P1[0], dy = P2[1] - P1[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, hcx = P2[0] + ux * 3 * uB, hcy = P2[1] + uy * 3 * uB;
      if (!a.droop) { p.ell(hcx, hcy, 5.4 * uB, 6.4 * uB, skin, ow * 0.7); p.stroke([[hcx - uy * 3.5 * uB, hcy + ux * 3.5 * uB], [hcx - uy * 6.5 * uB + ux * 2.5 * uB, hcy + ux * 6.5 * uB + uy * 2.5 * uB]], 2.4 * uB, skin); }
      else p.dot(P2[0], P2[1], 5.5 * uB);
      if (a.finger) { p.stroke([[hcx, hcy], [hcx + ux * 13 * uB, hcy + uy * 13 * uB]], 2.8 * uB, skin); }
      if (a.thumb) p.stroke([[hcx, hcy], [hcx + Math.sign(hcx - cx) * 5 * uB, hcy - 11 * uB]], 2.8 * uB, skin);
      return; }
    if (RL > 0) { const aw = 5.2 * uB * (1 + 1.0 * RL); p.stroke(curve(a.pts[0], [(a.pts[0][0] + a.pts[1][0]) / 2, (a.pts[0][1] + a.pts[1][1]) / 2], a.pts[1]), aw * 1.08, armCol); p.stroke(curve(a.pts[1], [(a.pts[1][0] + a.pts[2][0]) / 2, (a.pts[1][1] + a.pts[2][1]) / 2], a.pts[2]), aw * 0.85, O.short ? skin : armCol); }
    else p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * uB, armCol);
    const [hx, hy] = a.pts[2];
    if (RL > 0) { const dx = a.pts[2][0] - a.pts[1][0], dy = a.pts[2][1] - a.pts[1][1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
      const hcx = hx + ux * 4 * uB, hcy = hy + uy * 4 * uB; p.ell(hcx, hcy, 5.6 * uB, 7.2 * uB, skin, ow * 0.75);
      p.stroke([[hcx - uy * 4 * uB, hcy + ux * 4 * uB], [hcx - uy * 7.5 * uB + ux * 3 * uB, hcy + ux * 7.5 * uB + uy * 3 * uB]], 2.6 * uB, skin);
      p.stroke([[hcx - 3 * uB, hcy + 4 * uB], [hcx + 3 * uB, hcy + 4.5 * uB]], ow * 0.35, mul(skin, SH_SKIN)); }
    else p.dot(hx, hy, 5.5 * uB);
    if (a.finger) { const dx = a.pts[2][0] - a.pts[1][0], dy = a.pts[2][1] - a.pts[1][1], l = Math.hypot(dx, dy); p.stroke([[hx, hy], [hx + dx / l * 14 * uB, hy + dy / l * 14 * uB]], 2.6 * uB); }
    if (a.droop) for (let k = -1; k <= 1; k++) p.stroke([[hx, hy], [hx + Math.sign(hx - cx) * (6 + k * 1) * uB + k * 3 * uB, hy + 10 * uB + Math.abs(k) * 2 * uB]], 2.4 * uB);
    if (a.thumb) p.stroke([[hx, hy], [hx + Math.sign(hx - cx) * 6 * uB, hy - 12 * uB]], 2.6 * uB);
  };
  // spear behind
  if (O.spear && R === "spear") {
    const [hx, hy] = arms[1].pts[2], s0 = [hx + 2 * uB, sole - 2 * uB], s1 = [hx - 3 * uB, 70];
    p.band([s0, s1], old ? "#6d5236" : "#8a5a34", 4.2 * uB, 1.4 * uB, "round");
    const tip = [[s1[0] - 7 * uB, s1[1] + 6 * uB], [s1[0], s1[1] - 34 * uB], [s1[0] + 7 * uB, s1[1] + 6 * uB], [s1[0], s1[1] + 14 * uB]];
    p.poly(tip, old ? "#8b7c6a" : "#c9cfd6", 2 * uB);
    if (web) cobweb(p, s1[0] - 2 * uB, s1[1] + 60 * uB, 70 * uB, uB);
  }
  if (weapon) { const [hx, hy] = arms[1].pts[2]; drawWeapon(p, weapon, hx, hy, weaponAngle(weapon, opts), uB, opts); }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso
  if (dress) {
    const D = { a: 0.5 * WB * 0.98, b: 0.5 * ((sole - 0.35 * HB) - (chin - 0.2 * HB)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(cx, sole - 0.35 * HB - D.b, D);
    p.gradFill(dp, O.dress, mul(O.dress, SH_CLOTH), light); if (O.dressPat) p.clip(dp, () => clothesTorso(p, { tunic: O.dress, pattern: O.dressPat, patCol: O.patCol }, cx, { a: D.a / 1.3 * 1.3 }, chin, sole - 0.3 * HB, HB, uB)); p.inkRing(dp, ow, thick); if (O.zombie) zombieHem(p, O, cx - 0.88 * D.a, cx + 0.88 * D.a, sole - 0.36 * HB, uB, O.dress, seed + 3);
  }
  // skirt / pteruges below the torso
  if (!dress && !POL) {
    const skL = 0.3 - 0.22 * RL, sk = [[tcx - 0.92 * T.a, torsoBot - 0.2 * HB], [tcx + 0.92 * T.a, torsoBot - 0.2 * HB], [tcx + (1.0 - 0.12 * RL) * T.a, torsoBot + skL * HB], [tcx - (1.0 - 0.12 * RL) * T.a, torsoBot + skL * HB]];
    p.gradFill(sk, O.tunic, mul(O.tunic, SH_CLOTH), light); p.poly(sk, null, ow * 0.8);
    if (O.armor) for (let i = -3; i <= 3; i++) { const x = tcx + i * 0.27 * T.a, st = [[x - 9 * uB, torsoBot - 0.05 * HB], [x + 9 * uB, torsoBot - 0.05 * HB], [x + 9 * uB, torsoBot + 0.22 * HB], [x - 9 * uB, torsoBot + 0.22 * HB]]; p.poly(st, old ? "#5e4632" : LEATHER, 1.6 * uB); }
  }
  p.gradFill(tp, O.tunic, mul(O.tunic, SH_CLOTH), light);
  p.clip(tp, () => {
    if (O.armor) {
      const top = chin - 0.1 * HB, bot = torsoBot - 0.25 * HB, n = 5;
      for (let i = 0; i < n; i++) {
        const y0 = top + (bot - top) * i / n, y1 = top + (bot - top) * (i + 1) / n;
        const c = old ? (i % 2 ? "#8d8679" : "#9a9384") : (i % 2 ? "#a7b0ba" : "#bcc4cc");
        p.poly([[tcx - 1.5 * T.a, y0], [tcx + 1.5 * T.a, y0 + 3 * uB], [tcx + 1.5 * T.a, y1 + 3 * uB], [tcx - 1.5 * T.a, y1]], c, 1.8 * uB);
      }
      p.band([[tcx - 1.4 * T.a, torsoBot - 0.2 * HB], [tcx + 1.4 * T.a, torsoBot - 0.2 * HB]], LEATHER, 0.08 * HB, 1.5 * uB);
      for (let i = -2; i <= 2; i++) p.dot(tcx + i * 0.3 * T.a, torsoBot - 0.2 * HB, 2.4 * uB, BRASS);
      if (old) for (let i = 0; i < 5; i++) p.ell(tcx + Math.sin(i * 1.7) * 0.7 * T.a, top + (bot - top) * ((i * 0.31) % 1), 6 * uB, 3 * uB, "#8a4b22", 0);
    } else {
      p.band([[tcx - 1.4 * T.a, torsoBot - 0.24 * HB], [tcx + 1.4 * T.a, torsoBot - 0.24 * HB]], O.apron ? "#5a3b2a" : "#e2c27a", 0.05 * HB, 1.2 * uB);
      if (O.toga) p.band([[tcx - 1.0 * T.a, chin - 0.1 * HB], [tcx + 1.1 * T.a, torsoBot - 0.1 * HB]], O.toga, 0.16 * HB, 1.6 * uB);
      if (O.apron) p.poly([[tcx - 0.55 * T.a, torsoBot - 0.2 * HB], [tcx + 0.55 * T.a, torsoBot - 0.2 * HB], [tcx + 0.6 * T.a, torsoBot + 0.2 * HB], [tcx - 0.6 * T.a, torsoBot + 0.2 * HB]], O.apron, 1.6 * uB);
      clothesTorso(p, O, tcx, T, chin, torsoBot, HB, uB);
      if (POL) { const fc = mul(O.tunic, [0.72, 0.72, 0.78]) + '99', fw = 1.6 * uB; // cloth folds + side shadow + hem
        p.ell(tcx + 0.92 * T.a, tcy, 0.28 * T.a, 1.1 * T.b, mul(O.tunic, [0.78, 0.78, 0.86]) + '66', 0);
        for (const sd of [-1, 1]) { p.stroke([[tcx + sd * 0.62 * T.a, chin + 0.22 * HB], [tcx + sd * 0.5 * T.a, chin + 0.4 * HB]], fw, fc); p.stroke([[tcx + sd * 0.35 * T.a, torsoBot - 0.16 * HB], [tcx + sd * 0.2 * T.a, torsoBot - 0.02 * HB]], fw, fc); }
        p.stroke([[tcx - 0.05 * T.a, torsoBot + 0.02 * HB], [tcx + 0.12 * T.a, torsoBot + 0.14 * HB]], fw, fc); }
      if (O.zombie) zombieBody(p, O, tcx, T, chin, torsoBot, HB, uB, seed);
      p.stroke([[tcx - 0.2 * T.a, chin + 0.02 * HB], [tcx, chin + 0.16 * HB], [tcx + 0.2 * T.a, chin + 0.02 * HB]], 2 * uB);
    }
  });
  p.inkRing(tp, ow, thick);
  if (O.zombie && !dress) zombieHem(p, O, tcx - 0.95 * T.a, tcx + 0.95 * T.a, torsoBot + 0.26 * HB, uB, O.tunic, seed);
  if (O.armor) for (const s of [-1, 1]) { // shoulder plates
    const sp = ellPts(tcx + s * 0.72 * T.a, chin + 0.1 * HB, 0.42 * T.a, 0.13 * HB, 180, 360, s * 8, 20);
    p.poly(sp, old ? "#9a9384" : "#c5ccd3", 1.8 * uB);
  }
  if (O.moss) {/* reserved */}
  clothesOver(p, O, tcx, T, chin, torsoBot, HB, uB);
  for (const a of arms) if (a.front) drawArm(a);
  if (O.cane && (R === "hang" || R === "hip")) { const [hx, hy] = arms[1].pts[2]; p.band([[hx + 2 * uB, sole - 2 * uB], [hx + 2 * uB, hy - 6 * uB]], "#6b4a2a", 5 * uB, 1.4 * uB); p.stroke(ellPts(hx - 8 * uB, hy - 6 * uB, 10 * uB, 9 * uB, 180, 360, 0, 10), 5 * uB, "#6b4a2a"); p.dot(hx, hy, 5.5 * uB); }
  if (O.collar) { p.poly([[tcx - 0.28 * T.a, chin + 0.0 * HB], [tcx, chin + 0.2 * HB], [tcx + 0.28 * T.a, chin + 0.0 * HB]], "#f6f2ea", 1.6 * uB); p.poly([[tcx - 7 * uB, chin + 0.06 * HB], [tcx + 7 * uB, chin + 0.06 * HB], [tcx + 7 * uB, chin + 0.12 * HB], [tcx - 7 * uB, chin + 0.12 * HB]], O.tophat ? "#b8282b" : "#1f1d26", 1.2 * uB); }
  if (opts.notepad) { const [hx, hy] = arms[0].pts[2]; p.poly([[hx - 26 * uB, hy - 40 * uB], [hx + 14 * uB, hy - 44 * uB], [hx + 18 * uB, hy + 8 * uB], [hx - 22 * uB, hy + 12 * uB]], "#fbf6e6", 2 * uB); for (let k = 0; k < 4; k++) p.stroke([[hx - 18 * uB, hy - 30 * uB + k * 10 * uB], [hx + 10 * uB, hy - 32 * uB + k * 10 * uB]], 1.4 * uB, "#7a7a8a"); p.dot(hx, hy, 5.5 * uB); }
  if (opts.glass) { const [hx, hy] = arms[1].pts[2]; p.poly([[hx - 9 * uB, hy - 38 * uB], [hx + 9 * uB, hy - 38 * uB], [hx + 6 * uB, hy - 18 * uB], [hx - 6 * uB, hy - 18 * uB]], "#c8304a", 1.6 * uB); p.stroke([[hx, hy - 18 * uB], [hx, hy - 4 * uB]], 2 * uB); p.dot(hx, hy, 5.5 * uB); }
  if (opts.cloche) { const [hx, hy] = arms[1].pts[2]; p.ell(hx, hy - 6 * uB, 34 * uB, 6 * uB, "#e8e4da", 1.8 * uB); p.ell(hx, hy - 8 * uB, 26 * uB, 24 * uB, "#d9dde2", 1.8 * uB, 180, 360); p.dot(hx, hy - 34 * uB, 4 * uB, "#d9dde2"); }
  if (opts.hammer) { const [hx, hy] = arms[1].pts[2]; p.band([[hx, hy + 30 * uB], [hx, hy - 40 * uB]], "#8a5a34", 5 * uB, 1.4 * uB); p.poly([[hx - 16 * uB, hy - 52 * uB], [hx + 22 * uB, hy - 52 * uB], [hx + 22 * uB, hy - 36 * uB], [hx - 16 * uB, hy - 36 * uB]], "#7c838a", 1.8 * uB); }
  if (opts.gun) { lmg(p, tcx - 10 * uB, torsoBot - 0.38 * HB, uB, opts.aimUp || 0); p.rot = tilt ? [rad(tilt), cx, hipY] : null;
    for (const hx of [tcx - 18 * uB, tcx + 28 * uB]) p.dot(hx, torsoBot - 0.36 * HB + (hx > tcx ? -8 * uB : 10 * uB), 5.5 * uB); }

  // shield in front, held by the left hand
  if (O.shield && L === "shield") {
    const sx = tcx - 0.55 * T.a, sy = torsoBot + 0.05 * HB, sw = 0.36 * WB, sh = 0.78 * HB;
    const sp = rrect(sx - sw, sy - sh, sx + sw, sy + sh, 8 * uB);
    p.gradFill(sp, "#c0302c", "#7d1d22", light);
    p.clip(sp, () => {
      p.band([[sx - sw, sy], [sx + sw, sy]], BRASS, 6 * uB, 1.2 * uB);
      p.band([[sx, sy - sh], [sx, sy + sh]], BRASS, 6 * uB, 1.2 * uB);
      for (const s of [-1, 1]) { p.stroke([[sx + s * 12 * uB, sy - 14 * uB], [sx + s * 34 * uB, sy - 46 * uB], [sx + s * 22 * uB, sy - 44 * uB], [sx + s * 46 * uB, sy - 74 * uB]], 3.5 * uB, BRASS); p.stroke([[sx + s * 12 * uB, sy + 14 * uB], [sx + s * 34 * uB, sy + 46 * uB], [sx + s * 22 * uB, sy + 44 * uB], [sx + s * 46 * uB, sy + 74 * uB]], 3.5 * uB, BRASS); }
      p.stroke(ellPts(sx - sw * 0.5, sy - sh * 0.7, sw * 0.3, sh * 0.1, 200, 320, 0, 10), 3 * uB, "#ffffff44");
    });
    p.ell(sx, sy, 13 * uB, 13 * uB, "#e6c068", 2.2 * uB);
    p.inkRing(sp, ow, thick);
  }
  // ---- head ----
  const [cpx, cpy] = rotAbout([cx, chin], rad(tilt), [cx, hipY]);
  const Ah = tilt + headTilt;
  p.rot = Ah ? [rad(Ah), cx, chin, cpx - cx, cpy - chin] : null;
  if (helmet) galea(p, H, cx, hc, light, thick, ow, old, u);
  const hp = blobPts(cx, hc, H);
  if (RL > 0) { // neck + ears behind the head
    const nw = 0.28 * H.a * (1 + 0.25 * RL), ny0 = chin - 0.2 * HB + 0.04 * HB, ny1 = hc + 0.5 * H.b;
    if (ny0 > ny1) { const neck = [[cx - nw * 1.1, ny0], [cx - nw, ny1], [cx + nw, ny1], [cx + nw * 1.1, ny0]];
      p.gradFill(neck, mul(skin, [0.86, 0.8, 0.78]), mul(skin, SH_SKIN), light); for (const sd of [-1, 1]) p.stroke([[cx + sd * nw * 1.1, ny0], [cx + sd * nw, ny1]], ow * 0.7); }
    if (!helmet) for (const sd of [-1, 1]) { const ex = cx + sd * H.a * 0.97, ey = hc + 0.08 * H.b; p.ell(ex, ey, 0.17 * H.a, 0.26 * H.b, mul(skin, [0.95, 0.9, 0.88]), ow * 0.7); p.stroke(ellPts(ex, ey, 0.08 * H.a, 0.13 * H.b, 100, 260, 0, 8).map(([x, y]) => [cx + (x - cx), y]), ow * 0.45, mul(skin, SH_SKIN)); }
  }
  if (O.style && O.style !== 'long' && O.hair && !helmet) hairBack(p, O, cx, hc, H, u, light);
  if (O.hair && !helmet && O.style !== 'bald' && O.style !== 'buzz') { const hb = blobPts(cx, hc - 0.03 * HH, { ...H, a: H.a * 1.04, b: H.b * 1.05 }); p.poly(hb, O.hair, 0); }
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (helmet) {
    const bandY = hc - H.b * 0.42, bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
    p.shadedFill(bp, old ? "#8f8a7e" : STEEL, mul(old ? "#8f8a7e" : STEEL, [0.62, 0.64, 0.72]), light, H.a, 0.4);
    p.clip(bp, () => { p.stroke(ellPts(cx - 20 * u, bandY - 0.3 * H.b, 0.25 * H.a, 0.18 * H.b, 200, 300, 0, 16), 5 * u, "#ffffff66");
      if (old) for (let i = 0; i < 9; i++) p.ell(cx + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (4 + (i % 3) * 2) * u, (2.5 + (i % 2)) * u, "#8a4b22", 0); });
    p.poly(bp, null, ow * 0.9);
    p.band([[cx - H.a * 1.05, bandY], [cx + H.a * 1.05, bandY]], old ? "#a88a4a" : BRASS, 7 * u, 1.8 * u, "round");
    p.poly(rrect(cx - 4 * u, bandY - 0.55 * H.b, cx + 4 * u, bandY - 3 * u, 2 * u), old ? "#a88a4a" : BRASS, 1.5 * u);
    cheeks(p, H, cx, hc, light, ow, old, u);
  } else if (O.slouch) slouchHat(p, cx, hc, H, u, O);
  else if (O.peak) peakCap(p, cx, hc, H, u, O);
  else if (O.straw) strawHat(p, cx, hc, H, u, O);
  else if (O.tophat) hatOn(p, { hat: "tophat", jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.cap) hatOn(p, { hat: "cap", cap: O.cap, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.hair && O.style) hairFront(p, O, cx, hc, H, u, light, hp, seed, facing);
  else if (O.hair) hatOn(p, { hat: "hair", hair: O.hair, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.helmet && nohelmet) { // bald old head with white side tufts
    for (const s of [-1, 1]) p.ell(cx + s * 0.9 * H.a, hc - 0.1 * H.b, 0.22 * H.a, 0.3 * H.b, "#f4f1ea", 3 * u);
  }
  if (O.beard) {
    const bd = blobPts(cx + 6 * u * facing, hc + 0.85 * H.b, { a: 0.62 * H.a, b: 0.75 * H.b, nTop: 2.4, nBot: 1.6, egg: -0.35, asym: 0, rot: 0, noise: 0.02, seed: seed + 4 });
    p.shadedFill(bd, O.beard, mul(O.beard, [0.86, 0.86, 0.92]), light, 0.6 * H.a, 0.3);
    p.clip(bd, () => { for (let i = -3; i <= 3; i++) p.stroke([[cx + i * 9 * u, hc + 0.45 * H.b], [cx + i * 7 * u, hc + 1.35 * H.b]], 1.2 * u, "#c9c4bb"); });
    p.inkRing(bd, ow * 0.8, thick);
  }
  if (O.zombie) zombieFaceUnder(p, O, cx, hc, H, u, facing);
  faceFront(p, cx, hc, W, expr, facing, look, lid, helmet, skin, O.beard ? O.beard : O.moustache, !!O.stout);
  if (opts.sweat) for (const sx of [-1, 1]) { const dy = ((opts.sweatT || 0) * 30) % 30; p.ell(cx + sx * H.a * 1.08, hc - 0.05 * H.b + dy * u, 5 * u, 8 * u, "#9fd4ff", 1.6 * u); }
  faceExtras(p, O, cx, hc, H, u, facing);
  if (RL > 0 && !O.zombie) { // nose, cheek shade, jaw shadow for a more solid, realistic head
    const nx = cx + 0.08 * H.a * facing, ny = hc + 0.2 * H.b;
    p.stroke([[nx - 0.02 * H.a, ny - 0.18 * H.b], [nx + 0.09 * H.a, ny + 0.04 * H.b], [nx - 0.05 * H.a, ny + 0.08 * H.b]], ow * 0.55, mul(skin, [0.62, 0.5, 0.48]));
    p.clip(hp, () => {
      p.ell(cx, hc + 1.02 * H.b, 0.8 * H.a, 0.16 * H.b, mul(skin, [0.8, 0.72, 0.72]) + '99', 0); });
  }
  if (O.zombie) zombieFace(p, O, cx, hc, H, u, facing, seed);
  if (O.brows) for (const s of [-1, 1]) p.ell(cx + 7 * u * facing + s * 14 * u, hc - 20 * u, 11 * u, 5 * u, O.brows, 2 * u);
  if (O.beard) { // re-draw the mouth over the beard for open mouths
    if (expr === "shock" || expr === "snore") p.ell(cx + 8 * u * facing, hc + 22 * u, 6 * u, 7 * u, "#5a1e28", 2 * u);
  }
  if (O.zombie && O.slime !== false) zombieDrips(p, O, cx, hc, H, u, opts.t || 0);
  p.rot = null;
  if (O.flies) zombieFlies(p, cx, hc, H, u, opts.t || 0);
  if (arms.some((a) => a.swirl)) { // cuckoo swirl next to the temple
    const a = arms.find((x) => x.swirl), [hx, hy] = a.pts[2], ph = opts.swirl || 0, pts = [];
    for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 4 + ph, r = (4 + i * 0.7) * u; pts.push([hx + Math.cos(t) * r, hy - 40 * u + Math.sin(t) * r]); }
    p.stroke(pts, 3 * u, "#ffffff"); p.stroke(pts, 1.4 * u, INK);
  }
};

/** loose helmet prop card (lifted off the old soldier) */
export const helmetCard = (p) => {
  const H = headBlob(3, 118, 0), u = 2 * H.a / 100, hc = 560, light = rad(-120), thick = thickAngle(light), ow = 5 * u;
  galea(p, H, 300, hc, light, thick, ow, true, u);
  const bandY = hc - H.b * 0.42, bp = ellPts(300, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
  // dark inside visible from below
  p.ell(300, bandY, H.a * 1.05, 0.12 * H.b, "#2a221e", 0);
  p.shadedFill(bp, "#8f8a7e", mul("#8f8a7e", [0.62, 0.64, 0.72]), light, H.a, 0.4);
  p.clip(bp, () => { for (let i = 0; i < 9; i++) p.ell(300 + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (4 + (i % 3) * 2) * u, (2.5 + (i % 2)) * u, "#8a4b22", 0); });
  p.poly(bp, null, ow * 0.9);
  p.band([[300 - H.a * 1.05, bandY], [300 + H.a * 1.05, bandY]], "#a88a4a", 7 * u, 1.8 * u, "round");
  cheeks(p, H, 300, hc, light, ow, true, u);
};

/** ZZZ for the sleeping guard */
export const fxZ = (p, t) => {
  const g = p.g; g.save(); g.font = "900 120px Arial Black, Arial"; g.lineJoin = "round";
  for (let i = 0; i < 3; i++) {
    const k = (t + i / 3) % 1, x = 220 + i * 70 + Math.sin(k * 6) * 20, y = 700 - k * 500, s = 0.5 + k * 0.7;
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = Math.min(1, (1 - k) * 2.5);
    g.lineWidth = 16; g.strokeStyle = INK; g.strokeText("Z", 0, 0); g.fillStyle = "#ffffff"; g.fillText("Z", 0, 0); g.restore();
  }
  g.restore();
};
/** falling leaf */
export const fxLeaf = (p, col) => { p.poly([[300, 380], [420, 470], [300, 620], [180, 470]], col, 14); p.stroke([[300, 400], [300, 600]], 8); };
/** dust cloud puff (k 0..1 growth) */
/** v5.8 FX cards: impact burst (k 0..1), speed lines, puff ring, sweat drop, '!' alert */
export const fxImpact = (p, k, col = '#ffe14a') => { const r0 = 120 + 220 * k, n = 10; const pts = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, r = i % 2 ? r0 * 0.45 : r0; pts.push([300 + Math.cos(a) * r, 500 + Math.sin(a) * r]); }
  const g = p.g; g.save(); g.globalAlpha = Math.max(0, 1 - k * 1.1); p.poly(pts, col, 14); p.poly(pts.map(([x, y]) => [300 + (x - 300) * 0.5, 500 + (y - 500) * 0.5]), '#ffffff', 0); g.restore(); };
export const fxSpeed = (p, k) => { const g = p.g; g.save(); g.globalAlpha = 0.85 * (1 - k); for (let i = 0; i < 7; i++) { const y = 220 + i * 90, x0 = 60 + ((i * 53) % 90); p.stroke([[x0 + k * 80, y], [x0 + 260 + k * 80, y]], 10 - i % 3 * 2, '#ffffff'); } g.restore(); };
export const fxAlert = (p) => { p.poly([[262, 300], [338, 300], [318, 620], [282, 620]], '#e8423a', 16); p.ell(300, 700, 40, 40, '#e8423a', 16); };
export const fxMuzzle = (p, k) => { const g = p.g; g.save(); g.globalAlpha = 1 - k; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = (i % 2 ? 90 : 210) * (0.7 + k); p.stroke([[300, 500], [300 + Math.cos(a) * r, 500 + Math.sin(a) * r]], 22, i % 2 ? '#ffd84a' : '#ffffff'); } p.ell(300, 500, 70, 70, '#fff6c0', 0); g.restore(); };
export const fxSmoke = (p, k, col = '#d8d8d8') => { const g = p.g; g.save(); g.globalAlpha = 0.7 * (1 - k); for (let i = 0; i < 6; i++) p.ell(300 + Math.cos(i * 1.1) * 60 * (1 + k * 2), 600 - k * 300 - i * 30, 60 + k * 90, 60 + k * 90, col, 0); g.restore(); };
export const fxSparks = (p, k) => { for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 60 + k * 260 + (i % 3) * 40; const x = 300 + Math.cos(a) * r, y = 500 + Math.sin(a) * r + k * k * 200; p.stroke([[x, y], [x - Math.cos(a) * 30, y - Math.sin(a) * 30]], 10, i % 2 ? '#ffd84a' : '#ff7a1a'); } };
export const fxSwoosh = (p, k, a0 = -150, a1 = 50) => { const g = p.g; g.save(); g.globalAlpha = 0.75 * (1 - k * 0.8); for (let i = 0; i < 3; i++) p.arc(300, 500, 330 - i * 40, 330 - i * 40, a0, a0 + (a1 - a0) * Math.min(1, 0.3 + k), 26 - i * 7, '#ffffff'); g.restore(); };
export const fxProjectile = (p, kind, t = 0) => { const T = { ang: t * 720 }; if (kind === 'bullet') { p.stroke([[60, 500], [540, 500]], 18, '#ffe36a'); p.stroke([[300, 500], [540, 500]], 10, '#ffffff'); }
  else if (kind === 'arrow') { p.band([[60, 500], [500, 500]], '#c8a060', 18, 4); p.poly([[500, 470], [580, 500], [500, 530]], '#c9cfd6', 6); p.poly([[60, 500], [20, 460], [110, 500], [20, 540]], '#e8423a', 4); }
  else if (kind === 'flare') { p.ell(300, 500, 60, 60, '#ff5a3a', 0); p.ell(300, 500, 30, 30, '#fff6c0', 0); for (let i = 0; i < 8; i++) p.stroke([[300, 500], [300 - 200 - i * 20, 500 + (i - 4) * 24]], 8, i % 2 ? '#ff9a2a' : '#ffd84a'); }
  else if (kind === 'nail') { p.stroke([[200, 500], [420, 500]], 10, '#c9cfd6'); p.stroke([[200, 470], [200, 530]], 12, '#c9cfd6'); }
  else if (kind === 'pebble') p.ell(300, 500, 40, 36, '#8a8e96', 8);
  else { p.g.save(); p.g.translate(300, 500); p.g.rotate(T.ang * Math.PI / 180); p.g.translate(-300, -500);
    if (kind === 'coconut') p.ell(300, 500, 110, 100, '#5a3a1e', 12); if (kind === 'brick') p.poly([[180, 440], [420, 440], [420, 560], [180, 560]], '#b8543a', 12);
    if (kind === 'can') p.poly([[230, 400], [370, 400], [370, 600], [230, 600]], '#4ab070', 12); if (kind === 'bottle') p.poly([[250, 380], [350, 380], [350, 620], [250, 620]], '#8fd0f0', 10);
    if (kind === 'firecracker') { p.poly([[260, 380], [340, 380], [340, 620], [260, 620]], '#d8342b', 10); for (let i = 0; i < 6; i++) p.stroke([[300, 380], [300 + Math.cos(i) * 90, 330 - Math.sin(i) * 60]], 8, '#ffd84a'); }
    p.g.restore(); } };
export const fxShell = (p, k) => { const x = 300 + k * 160, y = 500 - Math.sin(k * Math.PI) * 220 + k * 120; p.poly([[x - 14, y - 34], [x + 14, y - 34], [x + 14, y + 34], [x - 14, y + 34]], '#e2c060', 6); };
export const fxBoom = (p, k) => { const g = p.g; g.save(); g.globalAlpha = 1 - k * 0.9; const r = 120 + k * 300; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = i % 2 ? r * 0.6 : r; p.dot(300 + Math.cos(a) * rr * 0.8, 500 + Math.sin(a) * rr * 0.8, 50 + 40 * (1 - k), i % 3 ? '#ff9a2a' : '#ffd84a'); } p.ell(300, 500, r * 0.5, r * 0.5, '#fff6c0', 0); g.restore(); };
export const fxDust = (p, k, col = "#e8dcc4") => {
  const g = p.g; g.save(); g.globalAlpha = Math.max(0, 1 - k * k);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = 90 + 150 * k; p.ell(300 + Math.cos(a) * r, 520 + Math.sin(a) * r * 0.6, 120 + 60 * k, 100 + 50 * k, col, 12); }
  p.ell(300, 520, 170 + 110 * k, 140 + 80 * k, col, 0);
  g.restore();
};
export const fxDrip = (p) => p.ell(300, 500, 40, 64, "#9fd4ff", 10);
export const fxWood = (p, seed) => { p.poly([[200, 420], [400, 400], [420, 560], [230, 600]], "#5b3d22", 14); p.stroke([[240, 450], [380, 440]], 6, "#3a2614"); p.ell(330, 520, 26, 18, "#4d7a32", 0); };

export const headCenter = (seed = 3) => { const H = headBlob(seed, 118, 0), HH = 2 * H.b; return 975 - 1.38 * HH - 1.08 * HH - H.b; };


/** original cartoon emu: shaggy body, long neck, blue-grey face. Faces +x. opts: pose stand|run|peck, step 0..1, blink, wing 0..1, tank 0..1, look */
export const emuCard = (p, opts = {}) => {
  const { pose = "stand", step = 0, blink = 0, wing = 0, tank = 0, look = 0, seed = 1, neck = 0 } = opts;
  const u = 1, sole = 975, two = Math.PI * 2;
  const body = "#6b5a4a", bodyD = "#4a3d33", bodyL = "#8a7663", leg = "#7d7b74", face = "#7c9ab4";
  const run = pose === "run", peck = pose === "peck";
  const lean = run ? 0.28 : 0;
  const bx = 280, by = run ? 560 : 540, bob = run ? 14 * Math.abs(Math.sin(two * step)) : 0;
  // legs
  for (const side of [0, 1]) {
    const ph = two * (step + side * 0.5);
    const sw = run ? 120 * Math.sin(ph) : (pose === "walk" ? 45 * Math.sin(ph) : (side ? 14 : -14));
    const lift = run ? Math.max(0, Math.cos(ph)) * 110 : (pose === "walk" ? Math.max(0, Math.cos(ph)) * 30 : 0);
    const hip = [bx + 10 + side * 12, by + 70 - bob], ft = [bx + 20 + sw, sole - 8 - lift], kn = [(hip[0] + ft[0]) / 2 + 40, (hip[1] + ft[1]) / 2 - 10];
    const col = side ? leg : mix(leg, INK, 0.3);
    p.stroke(curve(hip, kn, ft), 22, INK); p.stroke(curve(hip, kn, ft), 15, col);
    for (const d of [-26, 0, 30]) { p.stroke([[ft[0], ft[1]], [ft[0] + 34 + d * 0.3, ft[1] + 6 + Math.abs(d) * 0.12]], 10, INK); p.stroke([[ft[0], ft[1]], [ft[0] + 34 + d * 0.3, ft[1] + 6 + Math.abs(d) * 0.12]], 6, col); }
  }
  if (tank > 0) { // the joke: an emu in a tank hull
    const tx = bx - 10, ty = by + 30;
    p.poly([[tx - 190, ty - 40], [tx + 200, ty - 40], [tx + 230, ty + 70], [tx - 220, ty + 70]], "#5e6b3a", 7);
    p.poly([[tx - 230, ty + 60], [tx + 240, ty + 60], [tx + 210, ty + 150], [tx - 200, ty + 150]], "#3a3a34", 7);
    for (let i = 0; i < 7; i++) p.ell(tx - 170 + i * 58, ty + 106, 22, 22, "#6d6d64", 5);
    p.poly([[tx - 90, ty - 40], [tx - 70, ty - 120], [tx + 90, ty - 120], [tx + 110, ty - 40]], "#6b7a42", 7);
    p.band([[tx + 100, ty - 85], [tx + 280, ty - 100]], "#4e5a30", 22, 6);
    p.ell(tx - 120, ty + 10, 16, 16, "#e2c060", 4);
  } else {
    const B = { a: 175, b: 120, nTop: 2.0, nBot: 2.4, egg: 0.1, asym: 0.15, rot: -lean, noise: 0.05, seed: seed + 3 };
    const bp = blobPts(bx, by - bob, B);
    p.gradFill(bp, body, bodyD, rad(-120));
    p.clip(bp, () => { for (let i = 0; i < 26; i++) { const x = bx - 160 + (i * 37) % 320, y = by - 90 + ((i * 53) % 190) - bob; p.stroke([[x, y], [x - 26, y + 34]], 6, i % 2 ? bodyD : bodyL); } });
    p.inkRing(bp, 7, 1);
    // shaggy tail fringe
    for (let i = 0; i < 6; i++) p.stroke([[bx - 140, by - 40 + i * 18 - bob], [bx - 196 - (i % 2) * 14, by - 14 + i * 22 - bob]], 8, bodyD);
    // tiny wing: waves when wing>0
    const wa = rad(-20 - 110 * wing);
    const w0 = [bx + 40, by - 40 - bob], w1 = [w0[0] + 90 * Math.cos(wa), w0[1] + 90 * Math.sin(wa)];
    p.stroke([w0, w1], 30, INK); p.stroke([w0, w1], 22, bodyL);
    for (let k = 0; k < 3; k++) p.stroke([[w1[0], w1[1]], [w1[0] + 22 * Math.cos(wa + 0.5 - k * 0.5), w1[1] + 22 * Math.sin(wa + 0.5 - k * 0.5)]], 8, bodyD);
  }
  // neck + head
  const n0 = [bx + 120, by - 70 - bob];
  let hx = 390 + (run ? 70 : 0), hy = 230 + (run ? 90 : 0);
  if (peck) { hx = 470; hy = 900; }
  hx += neck * 30;
  const nm = [(n0[0] + hx) / 2 + (peck ? 50 : 30), (n0[1] + hy) / 2 + (peck ? -60 : 0)];
  p.stroke(curve(n0, nm, [hx, hy]), 50, INK); p.stroke(curve(n0, nm, [hx, hy]), 40, bodyL);
  p.clip(curve(n0, nm, [hx, hy]).concat([[hx + 30, hy], [n0[0] + 30, n0[1]]]), () => {});
  for (let k = 1; k < 6; k++) { const t = k / 6, q = curve(n0, nm, [hx, hy], 6)[k]; p.stroke([[q[0] - 14, q[1]], [q[0] + 10, q[1] + 6]], 4, bodyD); }
  const hd = { a: 46, b: 40, nTop: 2.2, nBot: 2.2, egg: 0.1, asym: 0.1, rot: 0, noise: 0.01, seed: seed + 9 };
  const hp = blobPts(hx, hy, hd);
  p.gradFill(hp, face, mix(face, INK, 0.35), rad(-120)); p.inkRing(hp, 6, 1);
  for (let i = 0; i < 5; i++) p.stroke([[hx - 30 + i * 12, hy - 34], [hx - 34 + i * 12, hy - 52]], 4, bodyD); // head fluff
  // beak
  const bk = peck ? [[hx + 20, hy + 10], [hx + 40, hy + 66], [hx + 2, hy + 30]] : [[hx + 36, hy - 4], [hx + 98, hy + 10], [hx + 36, hy + 18]];
  p.poly(bk, "#4a4038", 5);
  // eye (big, cartoon)
  const ex = hx + 10 + look * 4, ey = hy - 8;
  p.ell(ex, ey, 17, 17 * (1 - 0.9 * blink), "#fff6e6", 4);
  if (blink < 0.6) p.ell(ex + 5 + look * 4, ey + 1, 8, 9 * (1 - blink), INK, 0);
  if (blink < 0.6) p.ell(ex + 8 + look * 4, ey - 3, 3, 3, "#ffffff", 0);
  p.stroke([[ex - 18, ey - 22], [ex + 16, ey - 18]], 5, INK);
};

/** cartoon banana for the "bent like a banana" gag */
export const bananaCard = (p) => {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, a = Math.PI * (0.15 + 0.7 * t); pts.push([300 + 260 * Math.cos(a), 760 - 420 * Math.sin(a) * 0.9]); }
  const inner = pts.map(([x, y], i) => { const t = i / 24, w = 70 * Math.sin(Math.PI * t) + 8; return [x + (300 - x) * w / 260, y + (760 - y) * w / 380]; });
  const poly = pts.concat(inner.reverse());
  p.gradFill(poly, "#ffd84a", "#d9a51c", -2.0); p.inkRing(poly, 8, 1);
  p.stroke([[pts[0][0] - 4, pts[0][1]], [pts[0][0] + 14, pts[0][1] + 26]], 14, "#5a4a22");
  p.ell(pts[24][0], pts[24][1], 12, 10, "#5a4a22", 4);
};

/** cartoon rhino (side view) for the "fat like a rhino" gag */
export const rhinoCard = (p) => {
  const body = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; body.push([300 + 190 * Math.cos(a), 640 + 110 * Math.sin(a) * (Math.sin(a) > 0 ? 1.05 : 0.95)]); }
  for (const [x, w] of [[160, 34], [230, 34], [370, 34], [440, 34]]) { const lg = [[x - w, 660], [x + w, 660], [x + w - 2, 860], [x - w + 2, 860]]; p.gradFill(lg, "#9aa0a8", "#6c727c", -2.0); p.inkRing(lg, 8, 1); }
  p.gradFill(body, "#a9afb7", "#747a84", -2.0); p.inkRing(body, 9, 1);
  const head = [[470, 560], [560, 600], [590, 690], [540, 720], [470, 700]]; p.gradFill(head, "#a9afb7", "#747a84", -2.0); p.inkRing(head, 8, 1);
  p.poly([[548, 612], [582, 470], [586, 640]], "#efe6d0", 6); p.poly([[520, 600], [536, 540], [548, 606]], "#efe6d0", 5);
  p.ell(500, 625, 9, 10, "#1b1a20", 0); p.ell(468, 560, 16, 26, "#9aa0a8", 6);
  p.stroke([[112, 610], [92, 660]], 8);
};
/** Victorian invitation card with diegetic English text */
export const inviteCard = (p) => {
  const g = p.g, r = [[70, 330], [530, 330], [530, 690], [70, 690]];
  p.gradFill(r, "#fbf3dc", "#e2d2a6", -2.0); p.inkRing(r, 8, 1);
  p.poly([[96, 356], [504, 356], [504, 664], [96, 664]], null, 3);
  g.save(); g.fillStyle = "#3a2414"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "italic 34px Georgia, serif"; g.fillText("You are invited to", 300, 400);
  g.font = "bold 56px Georgia, serif"; g.fillText("DINNER", 300, 462);
  g.font = "italic 30px Georgia, serif"; g.fillText("inside the", 300, 512);
  g.font = "bold 46px Georgia, serif"; g.fillStyle = "#8a2a1a"; g.fillText("IGUANODON", 300, 560);
  g.font = "28px Georgia, serif"; g.fillStyle = "#3a2414"; g.fillText("31 December 1853", 300, 620); g.restore();
  // little dino doodle in the corner
  p.ell(470, 640, 22, 12, "#7aa64c", 3); p.ell(494, 628, 9, 7, "#7aa64c", 3);
};
/** big flat bone for the "only a few bones" insert */
export const boneCard = (p, kind = 0) => {
  if (kind === 2) { const t = [[260, 700], [340, 700], [300, 480]]; p.gradFill(t, "#f4ecd6", "#cbbf9c", -2.0); p.inkRing(t, 8, 1); return; }
  const L = kind ? 300 : 420, y = 600;
  p.band([[300 - L / 2, y], [300 + L / 2, y]], "#efe5cc", 46, 8, "round");
  for (const s of [-1, 1]) for (const d of [-1, 1]) p.ell(300 + s * L / 2, y + d * 26, 34, 32, "#efe5cc", 8);
  p.band([[300 - L / 2 + 20, y], [300 + L / 2 - 20, y]], "#efe5cc", 40, 0);
};
