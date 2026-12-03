# Unified image for the QaAuto-Fedramp-ECFAX monorepo.
# Select which module suite runs by default with the MODULE and SUITE build args:
#   docker build --build-arg MODULE=acs --build-arg SUITE=smoke -t ecfax-qa .
FROM node:26.14.0-alpine

# native deps for canvas / sharp / pdf+tiff comparison used by IRIS and INBOUND
RUN apk add --no-cache \
    build-base \
    cairo-dev \
    jpeg-dev \
    pango-dev \
    giflib-dev \
    librsvg-dev \
    vips-dev \
    python3

WORKDIR /qaauto-fedramp-ecfax

COPY package.json ./
RUN npm install

COPY . .

ARG MODULE=acs
ARG SUITE=smoke
ENV MODULE=${MODULE}
ENV SUITE=${SUITE}

# Runs e.g. `npm run acs:smoke`. Override at run time:
#   docker run ecfax-qa npm run iris:regression
CMD ["sh", "-c", "npm run ${MODULE}:${SUITE}"]
