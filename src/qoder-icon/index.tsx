// @ts-nocheck
// Self-contained SVG icon components for open-source standalone UI bundling.
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import type { SVGProps } from "react";

export type QoderIconProps = SVGProps<SVGSVGElement> & {
  size?: number | string;
  color?: string;
};

export const QoderAddLargeLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M13.0001 10.9999L22.0002 10.9997L22.0002 12.9997L13.0001 12.9999L13.0001 21.9998L11.0001 21.9998L11.0001 12.9999L2.00004 13.0001L2 11.0001L11.0001 10.9999L11 2.00025L13 2.00024L13.0001 10.9999Z" }) }));
};

export const QoderAddMediumLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M11 11V3.5H13V11H20.5V13H13V20.5H11V13H3.5V11Z" }) }));
};

export const QoderArrowDownSLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M11.9999 13.1714L16.9497 8.22168L18.3639 9.63589L11.9999 15.9999L5.63599 9.63589L7.0502 8.22168L11.9999 13.1714Z" }) }));
};

export const QoderArrowGoBackLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M5.82843 6.99955L8.36396 9.53509L6.94975 10.9493L2 5.99955L6.94975 1.0498L8.36396 2.46402L5.82843 4.99955H13C17.4183 4.99955 21 8.58127 21 12.9996C21 17.4178 17.4183 20.9996 13 20.9996H4V18.9996H13C16.3137 18.9996 19 16.3133 19 12.9996C19 9.68584 16.3137 6.99955 13 6.99955H5.82843Z" }) }));
};

export const QoderArrowGoForwardLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M18.1716 6.99955H11C7.68629 6.99955 5 9.68584 5 12.9996C5 16.3133 7.68629 18.9996 11 18.9996H20V20.9996H11C6.58172 20.9996 3 17.4178 3 12.9996C3 8.58127 6.58172 4.99955 11 4.99955H18.1716L15.636 2.46402L17.0503 1.0498L22 5.99955L17.0503 10.9493L15.636 9.53509L18.1716 6.99955Z" }) }));
};

export const QoderArrowLeftSLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M10.8284 12.0007L15.7782 16.9504L14.364 18.3646L8 12.0007L14.364 5.63672L15.7782 7.05093L10.8284 12.0007Z" }) }));
};

export const QoderArrowRightLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" }) }));
};

export const QoderArrowRightSLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M13.1717 12.0007L8.22192 7.05093L9.63614 5.63672L16.0001 12.0007L9.63614 18.3646L8.22192 16.9504L13.1717 12.0007Z" }) }));
};

export const QoderArrowUpLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M13.0001 7.82843V20H11.0001V7.82843L5.63614 13.1924L4.22192 11.7782L12.0001 4L19.7783 11.7782L18.3641 13.1924L13.0001 7.82843Z" }) }));
};

export const QoderAspectRatioLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M21 3C21.5523 3 22 3.44772 22 4V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3H21ZM20 5H4V19H20V5ZM13 17V15H16V12H18V17H13ZM11 7V9H8V12H6V7H11Z" }) }));
};

export const QoderBrainAi3Line = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M19.5 4.7832V7.6709L22 9.11426V14.8867L19.499 16.3311L19.5 19.2178L14.5 22.1045L12 20.6611L9.5 22.1045L4.5 19.2178V16.3311L2 14.8877L2.00098 9.11328L4.5 7.66992V4.78418L9.5 1.89746L11.999 3.34082L14.501 1.89648L19.5 4.7832ZM13 5.07227V7H11V5.07324L9.5 4.20703L6.49902 5.93848V8.8252L4 10.2676V13.7334L6.5 15.1768V18.0635L9.5 19.7959L11 18.9287V17H13V18.9297L14.5 19.7959L17.5 18.0625V15.1768L20 13.7324V10.2695L17.499 8.8252L17.5 5.9375L14.501 4.20605L13 5.07227ZM14.2646 13.1602C14.3529 12.9473 14.6472 12.9473 14.7354 13.1602L14.8623 13.4648C15.0783 13.986 15.4807 14.4027 15.9873 14.6279L16.3457 14.7871C16.5511 14.8784 16.5511 15.1773 16.3457 15.2686L15.9658 15.4375C15.4721 15.6571 15.0761 16.0586 14.8564 16.5625L14.7334 16.8447C14.6432 17.0517 14.3569 17.0517 14.2666 16.8447L14.1436 16.5625C13.9239 16.0586 13.5279 15.6571 13.0342 15.4375L12.6543 15.2686C12.4489 15.1773 12.4489 14.8784 12.6543 14.7871L13.0127 14.6279C13.5193 14.4027 13.9217 13.986 14.1377 13.4648L14.2646 13.1602ZM9.58789 7.7793C9.74239 7.40671 10.2577 7.4067 10.4121 7.7793L10.6338 8.31445C11.0118 9.22695 11.7161 9.95624 12.6025 10.3506L13.2305 10.6289C13.5899 10.7887 13.5897 11.3117 13.2305 11.4717L12.5654 11.7676C11.7013 12.152 11.0086 12.8548 10.624 13.7373L10.4082 14.2324C10.2504 14.5948 9.74973 14.5948 9.5918 14.2324L9.37598 13.7373C8.99143 12.8548 8.29875 12.152 7.43457 11.7676L6.76953 11.4717C6.41033 11.3117 6.41022 10.7887 6.76953 10.6289L7.39746 10.3506C8.2839 9.95624 8.98832 9.22697 9.36621 8.31445L9.58789 7.7793Z" }) }));
};

export const QoderCheckLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M9.9997 15.1709L19.1921 5.97852L20.6063 7.39273L9.9997 17.9993L3.63574 11.6354L5.04996 10.2212L9.9997 15.1709Z" }) }));
};

export const QoderCheckboxCircleFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM17.4571 9.45711L11 15.9142L6.79289 11.7071L8.20711 10.2929L11 13.0858L16.0429 8.04289L17.4571 9.45711Z" }) }));
};

export const QoderClaudeFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M5.92 15.3L9.86 13.1L9.92 12.9L9.86 12.8H9.66L9 12.76L6.76 12.7L4.8 12.6L2.9 12.5L2.42 12.4L2 11.8L2.04 11.5L2.44 11.24L3.02 11.28L4.28 11.38L6.18 11.5L7.56 11.58L9.6 11.82H9.92L9.96 11.68L9.86 11.6L9.78 11.52L7.8 10.2L5.68 8.8L4.56 7.98L3.96 7.58L3.66 7.18L3.54 6.34L4.08 5.74L4.82 5.8L5 5.84L5.74 6.42L7.34 7.64L9.4 9.2L9.7 9.44L9.82 9.36L9.84 9.3L9.7 9.08L8.6 7L7.4 4.92L6.86 4.06L6.72 3.54C6.66 3.34 6.64 3.14 6.64 2.94L7.24 2.1L7.6 2L8.44 2.12L8.76 2.4L9.28 3.6L10.1 5.46L11.4 7.98L11.8 8.74L12 9.42L12.06 9.62H12.2V9.52L12.3 8.08L12.5 6.34L12.7 4.1L12.76 3.46L13.08 2.7L13.68 2.3L14.2 2.52L14.6 3.1L14.54 3.46L14.32 5L13.8 7.42L13.5 9.06H13.68L13.88 8.84L14.7 7.76L16.08 6.04L16.68 5.34L17.4 4.6L17.86 4.24H18.72L19.34 5.18L19.06 6.16L18.18 7.28L17.44 8.22L16.38 9.64L15.74 10.78L15.8 10.86H15.94L18.34 10.34L19.62 10.12L21.14 9.86L21.84 10.18L21.92 10.5L21.64 11.18L20 11.58L18.08 11.98L15.22 12.64L15.18 12.66L15.22 12.72L16.5 12.84L17.06 12.88H18.42L20.94 13.08L21.6 13.48L21.98 14.02L21.92 14.42L20.9 14.94L19.54 14.62L16.34 13.86L15.26 13.6H15.1V13.68L16.02 14.58L17.68 16.08L19.8 18.02L19.9 18.5L19.64 18.9L19.36 18.86L17.52 17.46L16.8 16.86L15.2 15.5H15.1V15.64L15.46 16.18L17.42 19.12L17.52 20.02L17.38 20.3L16.86 20.5L16.32 20.38L15.16 18.78L13.96 16.98L13.02 15.34L12.92 15.42L12.34 21.46L12.08 21.76L11.48 22L10.98 21.6L10.7 21L10.98 19.76L11.3 18.16L11.56 16.88L11.8 15.3L11.94 14.78V14.74H11.8L10.6 16.4L8.8 18.86L7.36 20.38L7.02 20.52L6.42 20.22L6.48 19.66L6.8 19.2L8.8 16.64L10 15.06L10.8 14.14L10.78 14.04H10.72L5.44 17.48L4.5 17.6L4.1 17.2L4.14 16.6L4.34 16.4L5.94 15.3H5.92Z" }) }));
};

export const QoderCloseLargeLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M10.5859 12L2.79297 4.20706L4.20718 2.79285L12.0001 10.5857L19.793 2.79285L21.2072 4.20706L13.4143 12L21.2072 19.7928L19.793 21.2071L12.0001 13.4142L4.20718 21.2071L2.79297 19.7928L10.5859 12Z" }) }));
};

export const QoderCloseLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M11.9997 10.5865L16.9495 5.63672L18.3637 7.05093L13.4139 12.0007L18.3637 16.9504L16.9495 18.3646L11.9997 13.4149L7.04996 18.3646L5.63574 16.9504L10.5855 12.0007L5.63574 7.05093L7.04996 5.63672L11.9997 10.5865Z" }) }));
};

export const QoderCollapseDiagonalLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M15 4.00008H13V11.0001H20V9.00008H16.4142L20.7071 4.70718L19.2929 3.29297L15 7.58586V4.00008ZM4.00008 15H7.58586L3.29297 19.2929L4.70718 20.7071L9.00008 16.4142V20H11.0001V13H4.00008V15Z" }) }));
};

export const QoderCornerDownLeftLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M19.0001 13.9999L19.0002 5L17.0002 4.99997L17.0001 11.9999L6.8283 12L10.778 8.05024L9.36382 6.63603L2.99986 13L9.36382 19.364L10.778 17.9497L6.82826 14L19.0001 13.9999Z" }) }));
};

export const QoderDeepseekFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("g", { transform: "translate(-2.0472 -1.2786) scale(0.025946)", children: _jsx("path", { d: "M929.678222 254.122667c-9.045333-4.323556-12.913778 3.982222-18.204444 8.192-1.763556 1.365333-3.299556 3.185778-4.835556 4.778666-13.255111 13.937778-28.672 23.096889-48.810666 21.959111-29.468444-1.592889-54.613333 7.509333-76.913778 29.809778-4.721778-27.420444-20.48-43.804444-44.373334-54.385778-12.515556-5.461333-25.144889-10.922667-33.905777-22.755555-6.144-8.476444-7.793778-17.92-10.865778-27.192889-1.934222-5.518222-3.868444-11.320889-10.410667-12.288-7.111111-1.080889-9.898667 4.778667-12.686222 9.671111-11.093333 20.081778-15.36 42.268444-15.018667 64.625778 0.967111 50.346667 22.528 90.510222 65.365334 119.011555 4.835556 3.299556 6.144 6.599111 4.551111 11.377778-2.844444 9.784889-6.371556 19.342222-9.443556 29.240889-1.877333 6.257778-4.835556 7.623111-11.662222 4.892445a196.608 196.608 0 0 1-61.724444-41.415112c-30.435556-29.013333-58.026667-61.098667-92.330667-86.243555a403.285333 403.285333 0 0 0-24.462222-16.497778c-35.043556-33.564444 4.551111-61.212444 13.710222-64.455111 9.671111-3.413333 3.356444-15.189333-27.648-15.018667-31.004444 0.113778-59.392 10.353778-95.573333 24.007111a109.681778 109.681778 0 0 1-16.497778 4.778667 345.656889 345.656889 0 0 0-102.513778-3.584c-67.015111 7.395556-120.547556 38.684444-159.914667 92.046222-47.274667 64.170667-58.424889 137.102222-44.828444 213.105778 14.392889 80.156444 55.808 146.488889 119.466667 198.428445 66.104889 53.76 142.222222 80.099556 228.920888 75.093333 52.736-3.015111 111.388444-10.012444 177.607112-65.308445 16.725333 8.192 34.190222 11.491556 63.317333 13.937778 22.357333 2.048 43.918222-1.080889 60.586667-4.494222 26.168889-5.461333 24.291556-29.354667 14.904888-33.678222-76.686222-35.271111-59.790222-20.935111-75.093333-32.540445 38.912-45.511111 97.564444-92.728889 120.547556-245.76 1.763556-12.174222 0.284444-19.797333 0-29.582222-0.113778-6.030222 1.251556-8.362667 8.192-9.102222 19.228444-1.934222 37.888-7.566222 54.954666-16.611556 49.607111-26.737778 69.688889-70.712889 74.410667-123.448889 0.682667-7.964444-0.170667-16.384-8.817778-20.593777z m-432.64 474.282666c-74.24-57.571556-110.250667-76.572444-125.155555-75.719111-13.880889 0.796444-11.377778 16.497778-8.305778 26.737778 3.242667 10.126222 7.395556 17.066667 13.255111 25.941333 3.982222 5.859556 6.826667 14.620444-4.039111 21.162667-23.893333 14.620444-65.536-4.949333-67.470222-5.859556-48.355556-28.16-88.860444-65.308444-117.361778-116.053333a350.947556 350.947556 0 0 1-46.193778-157.297778c-0.682667-13.539556 3.356444-18.318222 17.009778-20.707555 17.92-3.299556 36.408889-3.982222 54.328889-1.365334 75.776 10.922667 140.344889 44.373333 194.389333 97.28 30.890667 30.151111 54.272 66.218667 78.279111 101.489778 25.6 37.376 53.191111 73.045333 88.177778 102.229334 12.401778 10.24 22.243556 18.033778 31.744 23.779555-28.501333 3.128889-76.060444 3.811556-108.657778-21.617778z m35.669334-225.905777a10.808889 10.808889 0 0 1 14.677333-10.126223 9.728 9.728 0 0 1 4.096 2.56 10.808889 10.808889 0 0 1-7.964445 18.318223 10.695111 10.695111 0 0 1-10.808888-10.752z m110.535111 55.978666a65.024 65.024 0 0 1-21.048889 5.518222 44.657778 44.657778 0 0 1-28.330667-8.817777c-9.671111-8.078222-16.668444-12.515556-19.626667-26.624a59.278222 59.278222 0 0 1 0.568889-20.593778c2.503111-11.491556-0.284444-18.887111-8.533333-25.6-6.599111-5.404444-15.132444-6.940444-24.462222-6.940445a20.081778 20.081778 0 0 1-8.988445-2.730666c-3.868444-1.877333-7.111111-6.656-3.982222-12.515556a40.049778 40.049778 0 0 1 6.826667-7.395555c12.572444-7.054222 27.192889-4.778667 40.675555 0.568889 12.515556 5.006222 21.959111 14.336 35.612445 27.420444 13.937778 15.815111 16.384 20.252444 24.348444 32.085333 6.257778 9.329778 11.946667 18.887111 15.872 29.809778 2.275556 6.826667-0.739556 12.344889-8.931555 15.758222v0.056889z" }) }) }));
};

export const QoderDeleteBinLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M17 6H22V8H20V21C20 21.5523 19.5523 22 19 22H5C4.44772 22 4 21.5523 4 21V8H2V6H7V3C7 2.44772 7.44772 2 8 2H16C16.5523 2 17 2.44772 17 3V6ZM18 8H6V20H18V8ZM9 11H11V17H9V11ZM13 11H15V17H13V11ZM9 4V6H15V4H9Z" }) }));
};

export const QoderDownloadLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M3 19H21V21H3V19ZM13 13.1716L19.0711 7.1005L20.4853 8.51472L12 17L3.51472 8.51472L4.92893 7.1005L11 13.1716V2H13V13.1716Z" }) }));
};

export const QoderEditLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M6.41421 15.89L16.5563 5.74785L15.1421 4.33363L5 14.4758V15.89H6.41421ZM7.24264 17.89H3V13.6473L14.435 2.21231C14.8256 1.82179 15.4587 1.82179 15.8492 2.21231L18.6777 5.04074C19.0682 5.43126 19.0682 6.06443 18.6777 6.45495L7.24264 17.89ZM3 19.89H21V21.89H3V19.89Z" }) }));
};

export const QoderExpandDiagonalLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M17.5858 5H14V3H21V10H19V6.41421L14.7071 10.7071L13.2929 9.29289L17.5858 5ZM3 14H5V17.5858L9.29289 13.2929L10.7071 14.7071L6.41421 19H10V21H3V14Z" }) }));
};

export const QoderEyeLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M12.0003 3C17.3924 3 21.8784 6.87976 22.8189 12C21.8784 17.1202 17.3924 21 12.0003 21C6.60812 21 2.12215 17.1202 1.18164 12C2.12215 6.87976 6.60812 3 12.0003 3ZM12.0003 19C16.2359 19 19.8603 16.052 20.7777 12C19.8603 7.94803 16.2359 5 12.0003 5C7.7646 5 4.14022 7.94803 3.22278 12C4.14022 16.052 7.7646 19 12.0003 19ZM12.0003 16.5C9.51498 16.5 7.50026 14.4853 7.50026 12C7.50026 9.51472 9.51498 7.5 12.0003 7.5C14.4855 7.5 16.5003 9.51472 16.5003 12C16.5003 14.4853 14.4855 16.5 12.0003 16.5ZM12.0003 14.5C13.381 14.5 14.5003 13.3807 14.5003 12C14.5003 10.6193 13.381 9.5 12.0003 9.5C10.6196 9.5 9.50026 10.6193 9.50026 12C9.50026 13.3807 10.6196 14.5 12.0003 14.5Z" }) }));
};

export const QoderEyeOffLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M17.8827 19.2968C16.1814 20.3755 14.1638 21.0002 12.0003 21.0002C6.60812 21.0002 2.12215 17.1204 1.18164 12.0002C1.61832 9.62282 2.81932 7.5129 4.52047 5.93457L1.39366 2.80777L2.80788 1.39355L22.6069 21.1925L21.1927 22.6068L17.8827 19.2968ZM5.9356 7.3497C4.60673 8.56015 3.6378 10.1672 3.22278 12.0002C4.14022 16.0521 7.7646 19.0002 12.0003 19.0002C13.5997 19.0002 15.112 18.5798 16.4243 17.8384L14.396 15.8101C13.7023 16.2472 12.8808 16.5002 12.0003 16.5002C9.51498 16.5002 7.50026 14.4854 7.50026 12.0002C7.50026 11.1196 7.75317 10.2981 8.19031 9.60442L5.9356 7.3497ZM12.9139 14.328L9.67246 11.0866C9.5613 11.3696 9.50026 11.6777 9.50026 12.0002C9.50026 13.3809 10.6196 14.5002 12.0003 14.5002C12.3227 14.5002 12.6309 14.4391 12.9139 14.328ZM20.8068 16.5925L19.376 15.1617C20.0319 14.2268 20.5154 13.1586 20.7777 12.0002C19.8603 7.94818 16.2359 5.00016 12.0003 5.00016C11.1544 5.00016 10.3329 5.11773 9.55249 5.33818L7.97446 3.76015C9.22127 3.26959 10.5793 3.00016 12.0003 3.00016C17.3924 3.00016 21.8784 6.87992 22.8189 12.0002C22.5067 13.6998 21.8038 15.2628 20.8068 16.5925ZM11.7229 7.50857C11.8146 7.50299 11.9071 7.50016 12.0003 7.50016C14.4855 7.50016 16.5003 9.51488 16.5003 12.0002C16.5003 12.0933 16.4974 12.1858 16.4919 12.2775L11.7229 7.50857Z" }) }));
};

export const QoderFileCopyLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M6.9998 6V3C6.9998 2.44772 7.44752 2 7.9998 2H19.9998C20.5521 2 20.9998 2.44772 20.9998 3V17C20.9998 17.5523 20.5521 18 19.9998 18H16.9998V20.9991C16.9998 21.5519 16.5499 22 15.993 22H4.00666C3.45059 22 3 21.5554 3 20.9991L3.0026 7.00087C3.0027 6.44811 3.45264 6 4.00942 6H6.9998ZM5.00242 8L5.00019 20H14.9998V8H5.00242ZM8.9998 6H16.9998V16H18.9998V4H8.9998V6Z" }) }));
};

export const QoderFileImageLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M15 8V4H5V20H19V8H15ZM3 2.9918C3 2.44405 3.44749 2 3.9985 2H16L20.9997 7L21 20.9925C21 21.5489 20.5551 22 20.0066 22H3.9934C3.44476 22 3 21.5447 3 21.0082V2.9918ZM11 9.5C11 10.3284 10.3284 11 9.5 11C8.67157 11 8 10.3284 8 9.5C8 8.67157 8.67157 8 9.5 8C10.3284 8 11 8.67157 11 9.5ZM17.5 17L13.5 10L8 17H17.5Z" }) }));
};

export const QoderFileTextLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M21 8V20.9932C21 21.5501 20.5552 22 20.0066 22H3.9934C3.44495 22 3 21.556 3 21.0082V2.9918C3 2.45531 3.4487 2 4.00221 2H14.9968L21 8ZM19 9H14V4H5V20H19V9ZM8 7H11V9H8V7ZM8 11H16V13H8V11ZM8 15H16V17H8V15Z" }) }));
};

export const QoderFileZipLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M20 22H4C3.44772 22 3 21.5523 3 21V3C3 2.44772 3.44772 2 4 2H20C20.5523 2 21 2.44772 21 3V21C21 21.5523 20.5523 22 20 22ZM19 20V4H5V20H19ZM14 12V17H10V14H12V12H14ZM12 4H14V6H12V4ZM10 6H12V8H10V6ZM12 8H14V10H12V8ZM10 10H12V12H10V10Z" }) }));
};

export const QoderFilmLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M2 3.9934C2 3.44476 2.45531 3 2.9918 3H21.0082C21.556 3 22 3.44495 22 3.9934V20.0066C22 20.5552 21.5447 21 21.0082 21H2.9918C2.44405 21 2 20.5551 2 20.0066V3.9934ZM8 5V19H16V5H8ZM4 5V7H6V5H4ZM18 5V7H20V5H18ZM4 9V11H6V9H4ZM18 9V11H20V9H18ZM4 13V15H6V13H4ZM18 13V15H20V13H18ZM4 17V19H6V17H4ZM18 17V19H20V17H18Z" }) }));
};

export const QoderFilter3Line = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M16 20H8V18H16V20ZM19 13H5V11H19V13ZM22 6H2V4H22V6Z" }) }));
};

export const QoderFlashlightLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M13 9H21L11 24V15H4L13 0V9ZM11 11V7.22063L7.53238 13H13V17.3944L17.263 11H11Z" }) }));
};

export const QoderFolderLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M4 5V19H20V7H11.5858L9.58579 5H4ZM12.4142 5H21C21.5523 5 22 5.44772 22 6V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3H10.4142L12.4142 5Z" }) }));
};

export const QoderFolderOpenLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M3 21C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3H10.4142L12.4142 5H20C20.5523 5 21 5.44772 21 6V9H19V7H11.5858L9.58579 5H4V16.998L5.5 11H22.5L20.1894 20.2425C20.0781 20.6877 19.6781 21 19.2192 21H3ZM19.9384 13H7.06155L5.56155 19H18.4384L19.9384 13Z" }) }));
};

export const QoderFullscreenExitLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M18 7H22V9H16V3H18V7ZM8 9H2V7H6V3H8V9ZM18 17V21H16V15H22V17H18ZM8 15V21H6V17H2V15H8Z" }) }));
};

export const QoderFullscreenLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M8 3V5H4V9H2V3H8ZM2 21V15H4V19H8V21H2ZM22 21H16V19H20V15H22V21ZM22 9H20V5H16V3H22V9Z" }) }));
};

export const QoderGeminiFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M23.9996 12.0235C17.5625 12.4117 12.4114 17.563 12.0232 24H11.9762C11.588 17.563 6.4369 12.4117 0 12.0235V11.9765C6.4369 11.5883 11.588 6.43719 11.9762 0H12.0232C12.4114 6.43719 17.5625 11.5883 23.9996 11.9765V12.0235Z" }) }));
};

export const QoderImageLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M2.9918 21C2.44405 21 2 20.5551 2 20.0066V3.9934C2 3.44476 2.45531 3 2.9918 3H21.0082C21.556 3 22 3.44495 22 3.9934V20.0066C22 20.5552 21.5447 21 21.0082 21H2.9918ZM20 15V5H4V19L14 9L20 15ZM20 17.8284L14 11.8284L6.82843 19H20V17.8284ZM8 11C6.89543 11 6 10.1046 6 9C6 7.89543 6.89543 7 8 7C9.10457 7 10 7.89543 10 9C10 10.1046 9.10457 11 8 11Z" }) }));
};

export const QoderInformationLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM11 7H13V9H11V7ZM11 11H13V17H11V11Z" }) }));
};

export const QoderKimiFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsxs("g", { transform: "translate(-7.70182275 -6.78955238) scale(0.21028787)", children: [_jsx("path", { d: "M139.13 36.5137C144.237 36.5137 148.377 40.6535 148.377 45.7602C148.377 50.867 144.237 55.0068 139.13 55.0068L130.972 55.0068C130.371 55.0068 129.884 54.5198 129.884 53.919L129.884 45.7602C129.884 40.6535 134.024 36.5137 139.13 36.5137Z" }), _jsx("path", { d: "M87.2905 90.3594L122.186 55.739C122.842 55.0865 122.473 53.7744 121.625 53.7744H102.848C102.644 53.7744 102.447 53.8577 102.288 54.0174L64.6898 91.3104C64.1035 91.8866 63.2366 91.3729 63.2366 90.4496V54.8782C63.2366 54.2673 62.8351 53.7744 62.3443 53.7744H49.406C48.9152 53.7744 48.5137 54.2673 48.5137 54.8782V131.575C48.5137 132.186 48.9152 132.679 49.406 132.679H62.3443C62.8351 132.679 63.2366 132.186 63.2366 131.575V115.948C63.2366 115.615 63.3577 115.295 63.5681 115.087L75.2254 103.522C75.5058 103.244 75.8946 103.202 76.2069 103.411L107.386 126.354C112.492 129.791 118.196 131.901 123.99 132.526C124.506 132.581 124.952 132.068 124.952 131.422V116.705C124.952 116.142 124.614 115.684 124.162 115.615C120.752 115.08 117.425 113.761 114.417 111.734L87.4244 92.1921C86.8635 91.8172 86.7934 90.8523 87.2905 90.3594Z" })] }) }));
};

export const QoderLoadingLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsxs("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: [_jsx("g", { clipPath: "url(#clip0_853_12732)", children: _jsx("path", { d: "M12 2C13.3132 2 14.6139 2.2582 15.8271 2.76074C17.0404 3.26329 18.1427 4.00015 19.0713 4.92871C19.9998 5.85727 20.7367 6.95964 21.2393 8.17285C21.7418 9.38611 22 10.6868 22 12H20C20 10.9494 19.7927 9.90908 19.3906 8.93848C18.9886 7.96795 18.4 7.08559 17.6572 6.34277C16.9144 5.59995 16.0321 5.01141 15.0615 4.60938C14.0909 4.20734 13.0506 4 12 4C10.9494 4 9.90908 4.20734 8.93848 4.60938C7.96795 5.01141 7.08559 5.59995 6.34277 6.34277C5.59995 7.08559 5.01141 7.96795 4.60938 8.93848C4.20734 9.90908 4 10.9494 4 12H2C2 10.6868 2.2582 9.38611 2.76074 8.17285C3.26329 6.95964 4.00015 5.85727 4.92871 4.92871C5.85727 4.00015 6.95964 3.26329 8.17285 2.76074C9.38611 2.2582 10.6868 2 12 2Z" }) }), _jsx("defs", { children: _jsx("clipPath", { id: "clip0_853_12732", children: _jsx("rect", { width: "24", height: "24" }) }) })] }));
};

export const QoderMinimaxFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("g", { transform: "translate(-2.6667 -2.6667) scale(0.028646)", children: _jsx("path", { d: "M648.917333 192c36.992 0 66.986667 29.653333 66.986667 66.261333v400a23.68 23.68 0 0 0 23.765333 22.698667 23.68 23.68 0 0 0 23.808-22.698667V419.157333a65.877333 65.877333 0 0 1 66.261334-65.578666A65.92 65.92 0 0 1 896 419.2v209.92a20.778667 20.778667 0 0 1-28.8 19.157333 20.778667 20.778667 0 0 1-12.970667-19.114666V419.2a24.32 24.32 0 0 0-24.490666-24.234667 24.405333 24.405333 0 0 0-24.533334 24.234667v239.104a65.194667 65.194667 0 0 1-65.536 64.853333 65.194667 65.194667 0 0 1-65.536-64.853333V258.304a25.088 25.088 0 0 0-25.173333-24.106667 25.130667 25.130667 0 0 0-25.301333 24.064v508.928A65.194667 65.194667 0 0 1 558.08 832a65.194667 65.194667 0 0 1-65.536-64.853333v-61.866667c0-11.392 9.344-20.650667 20.864-20.650667s20.864 9.258667 20.864 20.650667v61.866667c0 8.448 4.522667 16.213333 11.904 20.437333a24.106667 24.106667 0 0 0 32.512-8.618667 23.509333 23.509333 0 0 0 3.2-11.818666V258.218667c0-36.565333 29.994667-66.218667 66.986667-66.218667z m-181.589333 0c36.992 0 66.986667 29.653333 66.986667 66.261333v368.725334a20.608 20.608 0 0 1-20.906667 20.608 20.736 20.736 0 0 1-20.821333-20.608V258.218667a25.088 25.088 0 0 0-25.258667-24.917334 25.130667 25.130667 0 0 0-25.258667 24.96v448.426667a65.92 65.92 0 0 1-66.218666 65.493333 65.92 65.92 0 0 1-66.261334-65.536V419.2a24.362667 24.362667 0 0 0-33.877333-22.442667 24.362667 24.362667 0 0 0-15.189333 22.442667v121.6a65.92 65.92 0 0 1-66.261334 65.578667A66.048 66.048 0 0 1 128 540.8v-44.117333c0-11.392 9.344-20.650667 20.864-20.650667s20.906667 9.258667 20.906667 20.693333v44.074667c0 13.354667 10.965333 24.234667 24.490666 24.234667a24.362667 24.362667 0 0 0 24.533334-24.234667v-121.6A65.92 65.92 0 0 1 285.013333 353.578667a65.92 65.92 0 0 1 66.261334 65.536v287.488c0 13.397333 11.008 24.277333 24.576 24.277333a24.362667 24.362667 0 0 0 24.490666-24.277333V258.218667c0-36.565333 29.994667-66.218667 66.986667-66.218667z" }) }) }));
};

export const QoderModelAutoLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsxs("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: [_jsxs("g", { clipPath: "url(#clip0_1103_7640)", children: [_jsx("path", { fillRule: "evenodd", clipRule: "evenodd", d: "M20.55 22.1H18.7324L18.1113 20.0869H15.1896L14.5676 22.1H12.75L15.6353 13.8H17.6676L20.55 22.1ZM15.5912 18.787H17.7103L16.6686 15.4106H16.6343L15.5912 18.787Z" }), _jsx("path", { d: "M13.1982 2.33524C13.4741 2.02517 13.9129 1.91781 14.3008 2.06542C14.6888 2.21304 14.9452 2.58496 14.9452 3.00004V8.51503H19.3C19.7045 8.51503 20.0691 8.75869 20.2239 9.13236C20.3787 9.50602 20.2931 9.93612 20.0071 10.2221L18.0464 12.1829H15.2179L16.8858 10.515H12.9452V5.62802L6.42843 12.9513H10.301V18.6858L11.3 17.6868L12.3902 19.425L10.0081 21.8072C9.72212 22.0931 9.29199 22.1787 8.91832 22.0239C8.54466 21.8691 8.30105 21.5045 8.30104 21.1V14.9513H4.20001C3.80613 14.9513 3.44892 14.72 3.28766 14.3607C3.12641 14.0013 3.19116 13.5808 3.45299 13.2865L13.1982 2.33524Z" })] }), _jsx("defs", { children: _jsx("clipPath", { id: "clip0_1103_7640", children: _jsx("rect", { width: "24", height: "24" }) }) })] }));
};

export const QoderModelEfficientLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsxs("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: [_jsxs("g", { clipPath: "url(#clip0_1103_7641)", children: [_jsx("path", { d: "M19.4486 17.0136L18.0344 18.4278L16.6 16.9934V22.1H14.6V17.035L13.2071 18.4278L11.7929 17.0136L15.5 13.1858L19.4486 17.0136Z" }), _jsx("path", { d: "M13.2981 2.33524C13.5741 2.02517 14.0129 1.91781 14.4008 2.06542C14.7888 2.21304 15.0452 2.58496 15.0452 3.00004V8.51503H19.4C19.8046 8.51503 20.1692 8.7588 20.324 9.13261C20.4787 9.5064 20.3929 9.93659 20.1067 10.2225L17.3912 12.935L15.9778 11.52L16.9839 10.515H13.0452V5.62802L6.52841 12.9513H10.401V18.6877L10.9022 18.1871L12.3156 19.6021L10.1077 21.8076C9.82162 22.0933 9.39158 22.1787 9.01806 22.0238C8.64452 21.869 8.40102 21.5044 8.40102 21.1V14.9513H4.29999C3.9061 14.9513 3.5489 14.72 3.38764 14.3607C3.22639 14.0013 3.29113 13.5808 3.55297 13.2865L13.2981 2.33524Z" })] }), _jsx("defs", { children: _jsx("clipPath", { id: "clip0_1103_7641", children: _jsx("rect", { width: "24", height: "24" }) }) })] }));
};

export const QoderModelPerformanceLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsxs("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: [_jsxs("g", { clipPath: "url(#clip0_1103_7642)", children: [_jsx("path", { d: "M13.2981 2.33524C13.5741 2.02517 14.0129 1.91781 14.4008 2.06542C14.7888 2.21304 15.0452 2.58496 15.0452 3.00004V8.51503H19.4C19.8046 8.51503 20.1692 8.7588 20.324 9.13261C20.4787 9.5064 20.3929 9.93659 20.1067 10.2225L17.3912 12.935L15.9778 11.52L16.9839 10.515H13.0452V5.62802L6.52841 12.9513H10.401V18.6877L10.9022 18.1871L12.3156 19.6021L10.1077 21.8076C9.82162 22.0933 9.39158 22.1787 9.01806 22.0238C8.64452 21.869 8.40102 21.5044 8.40102 21.1V14.9513H4.29999C3.90611 14.9513 3.5489 14.72 3.38764 14.3607C3.22639 14.0013 3.29113 13.5808 3.55297 13.2865L13.2981 2.33524Z" }), _jsx("path", { d: "M16.2943 13.7933C16.3608 13.669 16.5391 13.669 16.6056 13.7933L17.6432 15.733C17.8076 16.0405 18.0596 16.2923 18.367 16.4568L20.3067 17.4943C20.4311 17.5609 20.4311 17.7392 20.3067 17.8056L18.367 18.8432C18.0596 19.0077 17.8076 19.2596 17.6432 19.567L16.6056 21.5068C16.5391 21.6311 16.3608 21.6311 16.2943 21.5068L15.2568 19.567C15.0923 19.2596 14.8404 19.0077 14.533 18.8432L12.5933 17.8056C12.4689 17.7391 12.4689 17.5609 12.5933 17.4943L14.533 16.4568C14.8404 16.2923 15.0923 16.0404 15.2568 15.733L16.2943 13.7933Z" }), _jsx("path", { d: "M6.82338 3.03891C7.229 3.82836 7.87167 4.47097 8.66112 4.8766L8.94999 5.02504L8.66112 5.17348C7.87167 5.5791 7.229 6.22172 6.82338 7.01117L6.67499 7.30004L6.52655 7.01117C6.12093 6.22172 5.4783 5.5791 4.68886 5.17348L4.39999 5.02504L4.68886 4.8766C5.4783 4.47098 6.12093 3.82835 6.52655 3.03891L6.67499 2.75004L6.82338 3.03891Z" })] }), _jsx("defs", { children: _jsx("clipPath", { id: "clip0_1103_7642", children: _jsx("rect", { width: "24", height: "24" }) }) })] }));
};

export const QoderModelUltimateLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsxs("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: [_jsxs("g", { clipPath: "url(#clip0_1103_7643)", children: [_jsx("path", { d: "M20.2415 14.8H17.8349L20.3986 17.3637L18.9844 18.7779L17.625 17.4185V22.7H15.625V17.31L14.1571 18.7779L12.7429 17.3637L15.3065 14.8H12.9415V12.8H20.2415V14.8Z" }), _jsx("path", { d: "M13.2981 2.33524C13.5741 2.02517 14.0129 1.91781 14.4008 2.06542C14.7888 2.21304 15.0452 2.58496 15.0452 3.00004V8.51503H19.4C19.8046 8.51503 20.1692 8.7588 20.324 9.13261C20.4787 9.5064 20.3929 9.9366 20.1067 10.2225L18.8062 11.52H15.9778L16.9839 10.515H13.0452V5.62802L6.52841 12.9513H10.401V18.6877L10.9022 18.1871L12.3156 19.6021L10.1077 21.8076C9.82162 22.0933 9.39157 22.1786 9.01805 22.0238C8.64453 21.869 8.40103 21.5044 8.40101 21.1V14.9513H4.29999C3.90611 14.9513 3.5489 14.72 3.38763 14.3607C3.22639 14.0013 3.29114 13.5808 3.55297 13.2865L13.2981 2.33524Z" }), _jsx("path", { d: "M6.82338 3.03891C7.229 3.82836 7.87167 4.47098 8.66112 4.8766L8.94999 5.02504L8.66112 5.17348C7.87167 5.5791 7.229 6.22172 6.82338 7.01117L6.67499 7.30004L6.52655 7.01117C6.12093 6.22172 5.4783 5.5791 4.68885 5.17348L4.39999 5.02504L4.68885 4.8766C5.4783 4.47098 6.12093 3.82835 6.52655 3.03891L6.67499 2.75004L6.82338 3.03891Z" })] }), _jsx("defs", { children: _jsx("clipPath", { id: "clip0_1103_7643", children: _jsx("rect", { width: "24", height: "24" }) }) })] }));
};

export const QoderMoreLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M4.5 10.5C3.675 10.5 3 11.175 3 12C3 12.825 3.675 13.5 4.5 13.5C5.325 13.5 6 12.825 6 12C6 11.175 5.325 10.5 4.5 10.5ZM19.5 10.5C18.675 10.5 18 11.175 18 12C18 12.825 18.675 13.5 19.5 13.5C20.325 13.5 21 12.825 21 12C21 11.175 20.325 10.5 19.5 10.5ZM12 10.5C11.175 10.5 10.5 11.175 10.5 12C10.5 12.825 11.175 13.5 12 13.5C12.825 13.5 13.5 12.825 13.5 12C13.5 11.175 12.825 10.5 12 10.5Z" }) }));
};

export const QoderMovieLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M2 3.9934C2 3.44476 2.45531 3 2.9918 3H21.0082C21.556 3 22 3.44495 22 3.9934V20.0066C22 20.5552 21.5447 21 21.0082 21H2.9918C2.44405 21 2 20.5551 2 20.0066V3.9934ZM4 5V19H20V5H4ZM10.6219 8.41459L15.5008 11.6672C15.6846 11.7897 15.7343 12.0381 15.6117 12.2219C15.5824 12.2658 15.5447 12.3035 15.5008 12.3328L10.6219 15.5854C10.4381 15.708 10.1897 15.6583 10.0672 15.4745C10.0234 15.4088 10 15.3316 10 15.2526V8.74741C10 8.52649 10.1791 8.34741 10.4 8.34741C10.479 8.34741 10.5562 8.37078 10.6219 8.41459Z" }) }));
};

export const QoderMusicLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M12 13.5351V3H20V5H14V17C14 19.2091 12.2091 21 10 21C7.79086 21 6 19.2091 6 17C6 14.7909 7.79086 13 10 13C10.7286 13 11.4117 13.1948 12 13.5351ZM10 19C11.1046 19 12 18.1046 12 17C12 15.8954 11.1046 15 10 15C8.89543 15 8 15.8954 8 17C8 18.1046 8.89543 19 10 19Z" }) }));
};

export const QoderOpenaiFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M20.5624 10.1875C20.8124 9.5 20.8749 8.8125 20.8124 8.125C20.7499 7.4375 20.4999 6.75 20.1874 6.125C19.6249 5.1875 18.8124 4.4375 17.8749 4C16.8749 3.5625 15.8124 3.4375 14.7499 3.6875C14.2499 3.1875 13.6874 2.75 13.0624 2.4375C12.4374 2.125 11.6874 2 10.9999 2C9.9374 2 8.8749 2.3125 7.9999 2.9375C7.1249 3.5625 6.4999 4.4375 6.1874 5.4375C5.4374 5.625 4.8124 5.9375 4.1874 6.3125C3.6249 6.75 3.1874 7.3125 2.8124 7.875C2.24991 8.8125 2.06241 9.875 2.18741 10.9375C2.31241 12 2.7499 13 3.4374 13.8125C3.1874 14.5 3.1249 15.1875 3.1874 15.875C3.2499 16.5625 3.4999 17.25 3.8124 17.875C4.3749 18.8125 5.1874 19.5625 6.1249 20C7.1249 20.4375 8.1874 20.5625 9.2499 20.3125C9.7499 20.8125 10.3124 21.25 10.9374 21.5625C11.5624 21.875 12.3124 22 12.9999 22C14.0624 22 15.1249 21.6875 15.9999 21.0625C16.8749 20.4375 17.4999 19.5625 17.8124 18.5625C18.4999 18.4375 19.1874 18.125 19.7499 17.6875C20.3124 17.25 20.8124 16.75 21.1249 16.125C21.6874 15.1875 21.8749 14.125 21.7499 13.0625C21.6249 12 21.2499 11 20.5624 10.1875ZM13.0624 20.6875C12.0624 20.6875 11.3124 20.375 10.6249 19.8125C10.6249 19.8125 10.6874 19.75 10.7499 19.75L14.7499 17.4375C14.8749 17.375 14.9374 17.3125 14.9999 17.1875C15.0624 17.0625 15.0624 17 15.0624 16.875V11.25L16.7499 12.25V16.875C16.8124 19.0625 15.0624 20.6875 13.0624 20.6875ZM4.9999 17.25C4.5624 16.5 4.3749 15.625 4.5624 14.75C4.5624 14.75 4.6249 14.8125 4.6874 14.8125L8.6874 17.125C8.8124 17.1875 8.8749 17.1875 8.9999 17.1875C9.1249 17.1875 9.2499 17.1875 9.3124 17.125L14.1874 14.3125V16.25L10.1249 18.625C9.2499 19.125 8.2499 19.25 7.3124 19C6.3124 18.75 5.4999 18.125 4.9999 17.25ZM3.9374 8.5625C4.3749 7.8125 5.0624 7.25 5.8749 6.9375V7.0625V11.6875C5.8749 11.8125 5.8749 11.9375 5.9374 12C5.9999 12.125 6.0624 12.1875 6.1874 12.25L11.0624 15.0625L9.3749 16.0625L5.3749 13.75C4.4999 13.25 3.8749 12.4375 3.6249 11.5C3.3749 10.5625 3.4374 9.4375 3.9374 8.5625ZM17.7499 11.75L12.8749 8.9375L14.5624 7.9375L18.5624 10.25C19.1874 10.625 19.6874 11.125 19.9999 11.75C20.3124 12.375 20.4999 13.0625 20.4374 13.8125C20.3749 14.5 20.1249 15.1875 19.6874 15.75C19.2499 16.3125 18.6874 16.75 17.9999 17V12.25C17.9999 12.125 17.9999 12 17.9374 11.9375C17.9374 11.9375 17.8749 11.8125 17.7499 11.75ZM19.4374 9.25C19.4374 9.25 19.3749 9.1875 19.3124 9.1875L15.3124 6.875C15.1874 6.8125 15.1249 6.8125 14.9999 6.8125C14.8749 6.8125 14.7499 6.8125 14.6874 6.875L9.8124 9.6875V7.75L13.8749 5.375C14.4999 5 15.1874 4.875 15.9374 4.875C16.6249 4.875 17.3124 5.125 17.9374 5.5625C18.4999 6 18.9999 6.5625 19.2499 7.1875C19.4999 7.8125 19.5624 8.5625 19.4374 9.25ZM8.9374 12.75L7.2499 11.75V7.0625C7.2499 6.375 7.4374 5.625 7.8124 5.0625C8.1874 4.4375 8.7499 4 9.3749 3.6875C9.9999 3.375 10.7499 3.25 11.4374 3.375C12.1249 3.4375 12.8124 3.75 13.3749 4.1875C13.3749 4.1875 13.3124 4.25 13.2499 4.25L9.2499 6.5625C9.1249 6.625 9.0624 6.6875 8.9999 6.8125C8.9374 6.9375 8.9374 7 8.9374 7.125V12.75ZM9.8124 10.75L11.9999 9.5L14.1874 10.75V13.25L11.9999 14.5L9.8124 13.25V10.75Z" }) }));
};

export const QoderPauseFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M6 5H8V19H6V5ZM16 5H18V19H16V5Z" }) }));
};

export const QoderPencilLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M15.7279 9.57627L14.3137 8.16206L5 17.4758V18.89H6.41421L15.7279 9.57627ZM17.1421 8.16206L18.5563 6.74785L17.1421 5.33363L15.7279 6.74785L17.1421 8.16206ZM7.24264 20.89H3V16.6473L16.435 3.21231C16.8256 2.82179 17.4587 2.82179 17.8492 3.21231L20.6777 6.04074C21.0682 6.43126 21.0682 7.06443 20.6777 7.45495L7.24264 20.89Z" }) }));
};

export const QoderPlayFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M19.376 12.4161L8.77735 19.4818C8.54759 19.635 8.23715 19.5729 8.08397 19.3432C8.02922 19.261 8 19.1645 8 19.0658V4.93433C8 4.65818 8.22386 4.43433 8.5 4.43433C8.59871 4.43433 8.69522 4.46355 8.77735 4.5183L19.376 11.584C19.6057 11.7372 19.6678 12.0477 19.5146 12.2774C19.478 12.3323 19.4309 12.3795 19.376 12.4161Z" }) }));
};

export const QoderPlayLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M16.3944 12.0001L10 7.7371V16.263L16.3944 12.0001ZM19.376 12.4161L8.77735 19.4818C8.54759 19.635 8.23715 19.5729 8.08397 19.3432C8.02922 19.261 8 19.1645 8 19.0658V4.93433C8 4.65818 8.22386 4.43433 8.5 4.43433C8.59871 4.43433 8.69522 4.46355 8.77735 4.5183L19.376 11.584C19.6057 11.7372 19.6678 12.0477 19.5146 12.2774C19.478 12.3323 19.4309 12.3795 19.376 12.4161Z" }) }));
};

export const QoderPlayReverseFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M4.62407 12.4161L15.2227 19.4818C15.4524 19.635 15.7629 19.5729 15.9161 19.3432C15.9708 19.261 16 19.1645 16 19.0658V4.93433C16 4.65818 15.7762 4.43433 15.5 4.43433C15.4013 4.43433 15.3048 4.46355 15.2227 4.5183L4.62407 11.584C4.39431 11.7372 4.33222 12.0477 4.4854 12.2774C4.52201 12.3323 4.56914 12.3795 4.62407 12.4161Z" }) }));
};

export const QoderProgress4Line = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12ZM20 12C20 16.4183 16.4183 20 12 20C7.58172 20 4 16.4183 4 12C4 7.58172 7.58172 4 12 4C16.4183 4 20 7.58172 20 12ZM18 12C18 15.3137 15.3137 18 12 18V6C15.3137 6 18 8.68629 18 12Z" }) }));
};

export const QoderQwenAiFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsxs("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: [_jsx("path", { d: "M 18.600891894905 4.352506227272 L 13.679966355312 4.352506227272 C 13.679966355312 4.143204101296 13.626012918394 3.933901975321 13.517175812887 3.745995177779 L 12.858571789818 2.605531149132 C 12.641827810475 2.230647785719 12.241828191945 1.99902009964 11.80927046493 1.99902009964 L 10.492062418793 1.99902009964 C 10.058574460107 1.99902009964 9.658574841576 2.230647785719 9.441830862233 2.605531149132 L 7.425088599504 6.099481305411 C 7.208344620161 6.474364668824 7.208344620161 6.93575957764 7.425088599504 7.310642941054 L 8.083692622572 8.452037201371 C 8.300436601915 8.826920564785 8.700436220446 9.057618019193 9.132993947461 9.057618019193 L 18.600891894905 9.057618019193 C 19.034379853592 9.057618019193 19.434379472122 8.826920564785 19.651123451465 8.452037201371 L 20.309727474534 7.310642941054 C 20.525541222206 6.93575957764 20.525541222206 6.474364668824 20.309727474534 6.099481305411 L 19.651123451465 4.958087045093 C 19.434379472122 4.58320368168 19.034379853592 4.352506227272 18.600891894905 4.352506227272 Z" }), _jsx("path", { d: "M 2.331139969104 10.252035484758 L 4.791602738901 14.514357001282 C 4.610207563056 14.618542948435 4.45578910567 14.770170710808 4.347882231834 14.95807750835 L 3.689278208765 16.098541536997 C 3.472534229422 16.47342490041 3.472534229422 16.935750040897 3.689278208765 17.31063340431 L 4.347882231834 18.452027664628 C 4.564626211177 18.826911028041 4.964625829707 19.05760848245 5.397183556722 19.05760848245 L 9.431598313852 19.05760848245 C 9.865086272538 19.05760848245 10.265085891069 18.826911028041 10.481829870412 18.452027664628 L 11.14043389348 17.31063340431 C 11.356247641152 16.935750040897 11.356247641152 16.47342490041 11.14043389348 16.098541536997 L 6.406484919758 7.899479588797 C 6.189740940415 7.524596225384 5.789741321885 7.292968539305 5.356253363198 7.292968539305 L 4.039045317061 7.292968539305 C 3.606487590046 7.292968539305 3.206487971516 7.524596225384 2.989743992173 7.899479588797 L 2.331139969104 9.039943617444 C 2.114395989761 9.414826980857 2.114395989761 9.877152121344 2.331139969104 10.252035484758 Z" }), _jsx("path", { d: "M 15.575778500811 21.392489976661 L 18.036241270608 17.131098691807 C 18.217636446453 17.235284638959 18.426008340757 17.292959002561 18.641822088429 17.292959002561 L 19.959960366237 17.292959002561 C 20.392518093253 17.292959002561 20.792517711783 17.062261548153 21.009261691126 16.68737818474 L 21.667865714194 15.545983924422 C 21.884609693538 15.171100561009 21.884609693538 14.708775420522 21.667865714194 14.333892057108 L 19.651123451465 10.83994190083 C 19.434379472122 10.465058537417 19.034379853592 10.234361083009 18.600891894905 10.234361083009 L 17.283683848768 10.234361083009 C 16.851126121753 10.234361083009 16.451126503223 10.465058537417 16.23438252388 10.83994190083 L 11.500433550158 19.039934080701 C 11.283689570814 19.414817444114 11.283689570814 19.877142584601 11.500433550158 20.252025948014 L 12.159037573226 21.392489976661 C 12.375781552569 21.767373340074 12.775781171099 21.999001026154 13.208338898115 21.999001026154 L 14.525546944252 21.999001026154 C 14.959034902938 21.999001026154 15.359034521468 21.767373340074 15.575778500811 21.392489976661 Z" })] }));
};

export const QoderRefreshLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M5.46257 4.43262C7.21556 2.91688 9.5007 2 12 2C17.5228 2 22 6.47715 22 12C22 14.1361 21.3302 16.1158 20.1892 17.7406L17 12H20C20 7.58172 16.4183 4 12 4C9.84982 4 7.89777 4.84827 6.46023 6.22842L5.46257 4.43262ZM18.5374 19.5674C16.7844 21.0831 14.4993 22 12 22C6.47715 22 2 17.5228 2 12C2 9.86386 2.66979 7.88416 3.8108 6.25944L7 12H4C4 16.4183 7.58172 20 12 20C14.1502 20 16.1022 19.1517 17.5398 17.7716L18.5374 19.5674Z" }) }));
};

export const QoderScissorsLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M9.44618 8.02867L12 10.5825L18.7279 3.85457C19.509 3.07352 20.7753 3.07352 21.5563 3.85457L9.44618 15.9647C9.79807 16.5603 10 17.2549 10 17.9967C10 20.2058 8.20914 21.9967 6 21.9967C3.79086 21.9967 2 20.2058 2 17.9967C2 15.7876 3.79086 13.9967 6 13.9967C6.74181 13.9967 7.43645 14.1986 8.03197 14.5505L10.5858 11.9967L8.03197 9.44289C7.43645 9.79478 6.74181 9.9967 6 9.9967C3.79086 9.9967 2 8.20584 2 5.9967C2 3.78756 3.79086 1.9967 6 1.9967C8.20914 1.9967 10 3.78756 10 5.9967C10 6.73851 9.79807 7.43316 9.44618 8.02867ZM14.8255 13.408L21.5563 20.1388C20.7753 20.9199 19.509 20.9199 18.7279 20.1388L13.4113 14.8222L14.8255 13.408ZM7.41421 16.5825C7.05228 16.2206 6.55228 15.9967 6 15.9967C4.89543 15.9967 4 16.8921 4 17.9967C4 19.1013 4.89543 19.9967 6 19.9967C7.10457 19.9967 8 19.1013 8 17.9967C8 17.4444 7.77614 16.9444 7.41421 16.5825ZM7.41421 7.41092C7.77614 7.04899 8 6.54899 8 5.9967C8 4.89213 7.10457 3.9967 6 3.9967C4.89543 3.9967 4 4.89213 4 5.9967C4 7.10127 4.89543 7.9967 6 7.9967C6.55228 7.9967 7.05228 7.77285 7.41421 7.41092Z" }) }));
};

export const QoderSettings3Line = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M3.33946 17.0002C2.90721 16.2515 2.58277 15.4702 2.36133 14.6741C3.3338 14.1779 3.99972 13.1668 3.99972 12.0002C3.99972 10.8345 3.3348 9.824 2.36353 9.32741C2.81025 7.71651 3.65857 6.21627 4.86474 4.99001C5.7807 5.58416 6.98935 5.65534 7.99972 5.072C9.01009 4.48866 9.55277 3.40635 9.4962 2.31604C11.1613 1.8846 12.8847 1.90004 14.5031 2.31862C14.4475 3.40806 14.9901 4.48912 15.9997 5.072C17.0101 5.65532 18.2187 5.58416 19.1346 4.99007C19.7133 5.57986 20.2277 6.25151 20.66 7.00021C21.0922 7.7489 21.4167 8.53025 21.6381 9.32628C20.6656 9.82247 19.9997 10.8336 19.9997 12.0002C19.9997 13.166 20.6646 14.1764 21.6359 14.673C21.1892 16.2839 20.3409 17.7841 19.1347 19.0104C18.2187 18.4163 17.0101 18.3451 15.9997 18.9284C14.9893 19.5117 14.4467 20.5941 14.5032 21.6844C12.8382 22.1158 11.1148 22.1004 9.49633 21.6818C9.55191 20.5923 9.00929 19.5113 7.99972 18.9284C6.98938 18.3451 5.78079 18.4162 4.86484 19.0103C4.28617 18.4205 3.77172 17.7489 3.33946 17.0002ZM8.99972 17.1964C10.0911 17.8265 10.8749 18.8227 11.2503 19.9659C11.7486 20.0133 12.2502 20.014 12.7486 19.9675C13.1238 18.8237 13.9078 17.8268 14.9997 17.1964C16.0916 16.5659 17.347 16.3855 18.5252 16.6324C18.8146 16.224 19.0648 15.7892 19.2729 15.334C18.4706 14.4373 17.9997 13.2604 17.9997 12.0002C17.9997 10.74 18.4706 9.5632 19.2729 8.6665C19.1688 8.4405 19.0538 8.21822 18.9279 8.00021C18.802 7.78219 18.667 7.57148 18.5233 7.36842C17.3457 7.61476 16.0911 7.43414 14.9997 6.80405C13.9083 6.17395 13.1246 5.17768 12.7491 4.03455C12.2509 3.98714 11.7492 3.98646 11.2509 4.03292C10.8756 5.17671 10.0916 6.17364 8.99972 6.80405C7.9078 7.43447 6.65245 7.61494 5.47428 7.36803C5.18485 7.77641 4.93463 8.21117 4.72656 8.66637C5.52881 9.56311 5.99972 10.74 5.99972 12.0002C5.99972 13.2604 5.52883 14.4372 4.72656 15.3339C4.83067 15.5599 4.94564 15.7822 5.07152 16.0002C5.19739 16.2182 5.3324 16.4289 5.47612 16.632C6.65377 16.3857 7.90838 16.5663 8.99972 17.1964ZM11.9997 15.0002C10.3429 15.0002 8.99972 13.6571 8.99972 12.0002C8.99972 10.3434 10.3429 9.00021 11.9997 9.00021C13.6566 9.00021 14.9997 10.3434 14.9997 12.0002C14.9997 13.6571 13.6566 15.0002 11.9997 15.0002ZM11.9997 13.0002C12.552 13.0002 12.9997 12.5525 12.9997 12.0002C12.9997 11.4479 12.552 11.0002 11.9997 11.0002C11.4474 11.0002 10.9997 11.4479 10.9997 12.0002C10.9997 12.5525 11.4474 13.0002 11.9997 13.0002Z" }) }));
};

export const QoderSidebarFoldLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M5 5H13V19H5V5ZM19 19H15V5H19V19ZM4 3C3.44772 3 3 3.44772 3 4V20C3 20.5523 3.44772 21 4 21H20C20.5523 21 21 20.5523 21 20V4C21 3.44772 20.5523 3 20 3H4ZM7 12L11 8.5V15.5L7 12Z" }) }));
};

export const QoderSidebarUnfoldLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M5 5H13V19H5V5ZM19 19H15V5H19V19ZM4 3C3.44772 3 3 3.44772 3 4V20C3 20.5523 3.44772 21 4 21H20C20.5523 21 21 20.5523 21 20V4C21 3.44772 20.5523 3 20 3H4ZM11 12L7 8.5V15.5L11 12Z" }) }));
};

export const QoderSparklingLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M14 4.4375C15.3462 4.4375 16.4375 3.34619 16.4375 2H17.5625C17.5625 3.34619 18.6538 4.4375 20 4.4375V5.5625C18.6538 5.5625 17.5625 6.65381 17.5625 8H16.4375C16.4375 6.65381 15.3462 5.5625 14 5.5625V4.4375ZM1 11C4.31371 11 7 8.31371 7 5H9C9 8.31371 11.6863 11 15 11V13C11.6863 13 9 15.6863 9 19H7C7 15.6863 4.31371 13 1 13V11ZM4.87601 12C6.18717 12.7276 7.27243 13.8128 8 15.124 8.72757 13.8128 9.81283 12.7276 11.124 12 9.81283 11.2724 8.72757 10.1872 8 8.87601 7.27243 10.1872 6.18717 11.2724 4.87601 12ZM17.25 14C17.25 15.7949 15.7949 17.25 14 17.25V18.75C15.7949 18.75 17.25 20.2051 17.25 22H18.75C18.75 20.2051 20.2051 18.75 22 18.75V17.25C20.2051 17.25 18.75 15.7949 18.75 14H17.25Z" }) }));
};

export const QoderStopCircleLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM9 9H15V15H9V9Z" }) }));
};

export const QoderStopFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M6 5H18C18.5523 5 19 5.44772 19 6V18C19 18.5523 18.5523 19 18 19H6C5.44772 19 5 18.5523 5 18V6C5 5.44772 5.44772 5 6 5Z" }) }));
};

export const QoderSubtractLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M5 11V13H19V11H5Z" }) }));
};

export const QoderTerminalBoxLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M3 3H21C21.5523 3 22 3.44772 22 4V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3ZM4 5V19H20V5H4ZM12 15H18V17H12V15ZM8.66685 12L5.83842 9.17157L7.25264 7.75736L11.4953 12L7.25264 16.2426L5.83842 14.8284L8.66685 12Z" }) }));
};

export const QoderTimeLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM13 12H17V14H11V7H13V12Z" }) }));
};

export const QoderVolumeMuteLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M10 7.22056L6.60282 10.0001H3V14.0001H6.60282L10 16.7796V7.22056ZM5.88889 16.0001H2C1.44772 16.0001 1 15.5524 1 15.0001V9.00007C1 8.44778 1.44772 8.00007 2 8.00007H5.88889L11.1834 3.66821C11.3971 3.49335 11.7121 3.52485 11.887 3.73857C11.9601 3.8279 12 3.93977 12 4.05519V19.9449C12 20.2211 11.7761 20.4449 11.5 20.4449C11.3846 20.4449 11.2727 20.405 11.1834 20.3319L5.88889 16.0001ZM20.4142 12.0001L23.9497 15.5356L22.5355 16.9498L19 13.4143L15.4645 16.9498L14.0503 15.5356L17.5858 12.0001L14.0503 8.46454L15.4645 7.05032L19 10.5859L22.5355 7.05032L23.9497 8.46454L20.4142 12.0001Z" }) }));
};

export const QoderVolumeUpLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M6.60282 10.0001L10 7.22056V16.7796L6.60282 14.0001H3V10.0001H6.60282ZM2 16.0001H5.88889L11.1834 20.3319C11.2727 20.405 11.3846 20.4449 11.5 20.4449C11.7761 20.4449 12 20.2211 12 19.9449V4.05519C12 3.93977 11.9601 3.8279 11.887 3.73857C11.7121 3.52485 11.3971 3.49335 11.1834 3.66821L5.88889 8.00007H2C1.44772 8.00007 1 8.44778 1 9.00007V15.0001C1 15.5524 1.44772 16.0001 2 16.0001ZM23 12C23 15.292 21.5539 18.2463 19.2622 20.2622L17.8445 18.8444C19.7758 17.1937 21 14.7398 21 12C21 9.26016 19.7758 6.80629 17.8445 5.15557L19.2622 3.73779C21.5539 5.75368 23 8.70795 23 12ZM18 12C18 10.0883 17.106 8.38548 15.7133 7.28673L14.2842 8.71584C15.3213 9.43855 16 10.64 16 12C16 13.36 15.3213 14.5614 14.2842 15.2841L15.7133 16.7132C17.106 15.6145 18 13.9116 18 12Z" }) }));
};

export const QoderWindowLine = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M21 3C21.5523 3 22 3.44772 22 4V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3H21ZM20 11H4V19H20V11ZM20 5H4V9H20V5ZM11 6V8H9V6H11ZM7 6V8H5V6H7Z" }) }));
};

export const QoderZhipuAiFill = ({ size, color = 'currentColor', ...props }: QoderIconProps) => {
    const iconSize = size !== undefined ? size : '1em';
    return (_jsx("svg", { viewBox: "0 0 24 24", width: iconSize, height: iconSize, fill: color, xmlns: "http://www.w3.org/2000/svg", ...props, children: _jsx("path", { d: "M18.25 3C19.7688 3 21 4.23122 21 5.75V18.25C21 19.7688 19.7688 21 18.25 21H5.75C4.23122 21 3 19.7688 3 18.25V5.75C3 4.23122 4.23122 3 5.75 3H18.25ZM13.2402 6.73926L5.80859 17.2676H10.7627L18.1943 6.73926H13.2402ZM13.1602 15.7168C12.9206 15.7169 12.6947 15.8364 12.5615 16.0293L11.6885 17.2676H17.8818V15.7168H13.1602ZM6.12109 8.28418H10.8496C11.0893 8.28412 11.3161 8.16475 11.4492 7.97168L12.3145 6.73926C12.3061 6.73926 6.13275 6.74002 6.12109 6.7334V8.28418Z" }) }));
};
