import React, { forwardRef } from 'react';

/** npm mark, sized and tinted like `GithubIcon` so the two sit as a pair in the nav. */
export const NpmIcon = forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>((props, ref) => (
    <svg
        ref={ref}
        width="48"
        height="48"
        viewBox="-10.2941 -10.2941 44.5884 44.5884"
        xmlns="http://www.w3.org/2000/svg"
        {...props}
    >
        <title>npm</title>
        <rect x="-10.2941" y="-10.2941" width="44.5884" height="44.5884" rx="15" fill="currentColor" opacity="0.1" />
        <path fill="currentColor" d="M1.763 0C.786 0 0 .786 0 1.763v20.474C0 23.214.786 24 1.763 24h20.474c.977 0 1.763-.786 1.763-1.763V1.763C24 .786 23.214 0 22.237 0zM5.13 5.323l13.837.019-.009 13.836h-3.464l.01-10.382h-3.456L12.04 19.17H5.113z" />
    </svg>
));

NpmIcon.displayName = 'NpmIcon';
