typedef unsigned int uint32_t;

extern volatile uint32_t shared_value
    __attribute__((visibility("default")));

uint32_t consumer_get(void)
{
    return shared_value;
}
