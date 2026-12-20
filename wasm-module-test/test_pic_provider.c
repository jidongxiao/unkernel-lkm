typedef unsigned int uint32_t;

volatile uint32_t provider_counter = 100;

uint32_t provider_add(uint32_t value)
{
    provider_counter += value;
    return provider_counter;
}

uint32_t provider_get_counter(void)
{
    return provider_counter;
}
